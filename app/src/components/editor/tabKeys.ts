// Tab and Shift+Tab in the Markdown editor (FR-KN-ED-14, D-96). CodeMirror leaves Tab to the
// browser, which moved focus to the next field. Here Tab nests a list item under the item above and
// Shift+Tab moves it back out; elsewhere they indent as in a plain-text editor; while a suggestion
// list is open, Tab picks the highlighted suggestion. CodeMirror's own Ctrl+M (in defaultKeymap)
// switches Tab back to moving focus, and so does Escape followed by Tab.
import { acceptCompletion } from '@codemirror/autocomplete'
import { ensureSyntaxTree, syntaxTree } from '@codemirror/language'
import { type ChangeSpec, countColumn, EditorSelection, type EditorState, type Line, type SelectionRange, type StateCommand } from '@codemirror/state'
import type { KeyBinding } from '@codemirror/view'

/** Columns between tab stops, and the most that Shift+Tab takes away outside a list. */
const TAB = 4

type Node = ReturnType<ReturnType<typeof syntaxTree>['resolveInner']>

const isList = (n: Node | null | undefined): n is Node => n?.name === 'BulletList' || n?.name === 'OrderedList'

/** The spaces and tabs a line starts with. */
const leadOf = (line: Line) => /^[ \t]*/.exec(line.text)![0]

/** The column at `pos`, counting a tab as the editor shows it. */
function columnAt(state: EditorState, pos: number): number {
  const line = state.doc.lineAt(pos)
  return countColumn(line.text, state.tabSize, pos - line.from)
}

/** The first and last line a selection covers; a selection ending at the start of a line leaves that line out. */
function linesOf(state: EditorState, range: SelectionRange): [Line, Line] {
  const first = state.doc.lineAt(range.from)
  const last = state.doc.lineAt(range.to)
  return [first, last.number > first.number && range.to === last.from ? state.doc.line(last.number - 1) : last]
}

/**
 * The list item a line belongs to, or null: a blank line, a line outside any list, or a line in a
 * code block or a quote (where `>` comes before the indentation), which keep the plain Tab.
 */
function itemOf(state: EditorState, line: Line): Node | null {
  const lead = leadOf(line).length
  if (lead === line.length) return null
  const tree = ensureSyntaxTree(state, line.to, 200) ?? syntaxTree(state)
  let item: Node | null = null
  for (let n: Node | null = tree.resolveInner(line.from + lead, 1); n; n = n.parent) {
    if (n.name === 'FencedCode' || n.name === 'CodeBlock' || n.name === 'Blockquote') return null
    if (n.name === 'ListItem') item ??= n
  }
  return item
}

/** An item's marker (`-`, `*`, `3.`, `3)`), always its first child. */
const markOf = (item: Node) => item.firstChild!

/** The column of an item's marker. Not the item's own start: a nested item starts where its parent's text does. */
const markColumn = (state: EditorState, item: Node) => columnAt(state, markOf(item).from)

const numberOf = (state: EditorState, item: Node) => parseInt(state.sliceDoc(markOf(item).from, markOf(item).to), 10)

/** Where an item's text starts: after its marker and the spaces behind it (1 when there are none or more than 4). */
function textColumn(state: EditorState, item: Node): number {
  const mark = markOf(item)
  const line = state.doc.lineAt(mark.to)
  const after = line.text.slice(mark.to - line.from)
  const spaces = /^ */.exec(after)![0].length
  return columnAt(state, mark.to) + (spaces === 0 || spaces > 4 || spaces === after.length ? 1 : spaces)
}

/** Numbers `items` n, n+1, … keeping each marker's `.` or `)`. */
function renumber(state: EditorState, items: Iterable<Node>, n: number, changes: ChangeSpec[]) {
  for (const item of items) {
    const mark = markOf(item)
    changes.push({ from: mark.from, to: mark.to, insert: `${n++}${state.sliceDoc(mark.to - 1, mark.to)}` })
  }
}

/** `item` and the items after it in its list. */
function* itemsFrom(item: Node | null) {
  for (let s = item; s?.name === 'ListItem'; s = s.nextSibling) yield s
}

/** Moves the lines from `from` to `to` (positions) by `delta` columns; blank lines stay as they are. */
function shift(state: EditorState, from: number, to: number, delta: number, changes: ChangeSpec[]) {
  for (let i = state.doc.lineAt(from).number; i <= state.doc.lineAt(to).number; i++) {
    const line = state.doc.line(i)
    const lead = leadOf(line)
    if (lead.length === line.length) continue
    if (lead.includes('\t')) {
      const column = Math.max(0, countColumn(lead, state.tabSize) + delta)
      changes.push({ from: line.from, to: line.from + lead.length, insert: ' '.repeat(column) })
    } else if (delta > 0) changes.push({ from: line.from, insert: ' '.repeat(delta) })
    else changes.push({ from: line.from, to: line.from + Math.min(lead.length, -delta) })
  }
}

/**
 * Tab on a list line: nests `item` and the items after it that the selection reaches (up to `to`)
 * under the item above, lined up with its text or its sub-items. Markdown nests a numbered list only
 * when it starts at 1, so the moved items start at 1 or continue the sub-list they join. The first
 * item of a list has nothing to nest under: no changes.
 */
function nest(state: EditorState, item: Node, to: number): ChangeSpec[] {
  const above = item.prevSibling
  if (above?.name !== 'ListItem') return []
  const moved = [...itemsFrom(item)].filter((s) => s === item || s.from < to)
  const last = moved[moved.length - 1]
  const into = isList(above.lastChild) ? above.lastChild : null
  const delta = (into ? markColumn(state, into.firstChild!) : textColumn(state, above)) - markColumn(state, item)
  if (delta <= 0) return []
  const changes: ChangeSpec[] = []
  shift(state, item.from, last.to, delta, changes)
  if (item.parent!.name === 'OrderedList') {
    renumber(state, moved, into?.name === 'OrderedList' ? numberOf(state, into.lastChild!) + 1 : 1, changes)
    renumber(state, itemsFrom(last.nextSibling), numberOf(state, above) + 1, changes)
  }
  return changes
}

/**
 * Shift+Tab on a list line: moves `item` and the selected items after it out to their parent item's
 * level, right after it. The items after them in the old sub-list become their sub-items (a new
 * list, so numbered from 1). A top-level item stays: no changes.
 */
function unnest(state: EditorState, item: Node, to: number): ChangeSpec[] {
  const list = item.parent!
  const parent = list.parent
  if (parent?.name !== 'ListItem') return []
  const moved = [...itemsFrom(item)].filter((s) => s === item || s.from < to)
  const last = moved[moved.length - 1]
  const delta = markColumn(state, parent) - markColumn(state, item)
  if (delta >= 0) return []
  const changes: ChangeSpec[] = []
  shift(state, item.from, last.to, delta, changes)
  if (list.name === 'OrderedList') {
    const joins = parent.parent?.name === 'OrderedList'
    const n = joins ? numberOf(state, parent) + 1 : 1
    renumber(state, moved, n, changes)
    if (joins) renumber(state, itemsFrom(parent.nextSibling), n + moved.length, changes)
    renumber(state, itemsFrom(last.nextSibling), 1, changes)
  }
  return changes
}

/** Tab outside a list: spaces up to the next tab stop, or 4 more at the start of each line when the selection spans lines. */
const plainIndent: StateCommand = ({ state, dispatch }) => {
  const tr = state.changeByRange((range) => {
    const [first, last] = linesOf(state, range)
    if (first.number === last.number) {
      const insert = ' '.repeat(TAB - (columnAt(state, range.from) % TAB))
      return { changes: { from: range.from, to: range.to, insert }, range: EditorSelection.cursor(range.from + insert.length) }
    }
    const specs: ChangeSpec[] = []
    for (let i = first.number; i <= last.number; i++) {
      const line = state.doc.line(i)
      if (line.text.trim()) specs.push({ from: line.from, insert: ' '.repeat(TAB) })
    }
    const changes = state.changes(specs)
    return { changes, range: EditorSelection.range(changes.mapPos(range.anchor, 1), changes.mapPos(range.head, 1)) }
  })
  dispatch(state.update(tr, { scrollIntoView: true, userEvent: 'input.indent' }))
  return true
}

/** Shift+Tab outside a list: up to 4 spaces (or one tab) off the start of each selected line. */
const plainOutdent: StateCommand = ({ state, dispatch }) => {
  const changes: ChangeSpec[] = []
  const done = new Set<number>()
  for (const range of state.selection.ranges) {
    const [first, last] = linesOf(state, range)
    for (let i = first.number; i <= last.number; i++) {
      if (done.has(i)) continue
      done.add(i)
      const line = state.doc.line(i)
      const cut = line.text.startsWith('\t') ? 1 : Math.min(/^ */.exec(line.text)![0].length, TAB)
      if (cut) changes.push({ from: line.from, to: line.from + cut })
    }
  }
  if (changes.length) dispatch(state.update({ changes, scrollIntoView: true, userEvent: 'delete.dedent' }))
  return true
}

/** Runs the list command when the selection starts on a list line, else the plain one. Always takes the key. */
const byList =
  (list: typeof nest, plain: StateCommand): StateCommand =>
  ({ state, dispatch }) => {
    const main = state.selection.main
    const item = itemOf(state, state.doc.lineAt(main.from))
    if (!item) return plain({ state, dispatch })
    const changes = list(state, item, main.to)
    if (changes.length) dispatch(state.update({ changes, scrollIntoView: true, userEvent: 'input.indent' }))
    return true
  }

export const indentTab = byList(nest, plainIndent)
export const outdentTab = byList(unnest, plainOutdent)

/** Tab picks the highlighted suggestion while a list is open (as Enter does), else indents. */
export const tabKeymap: readonly KeyBinding[] = [{ key: 'Tab', run: (view) => acceptCompletion(view) || indentTab(view), shift: outdentTab }]
