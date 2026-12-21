import { ChevronDown, CircleCheckBig, KanbanSquare, List, Plus, RotateCcw, Search, SearchX } from 'lucide-react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { EmptyState, PageHeader } from '@/components/shared/PageHeader'
import { CategoryDot, TaskTypeIcon } from '@/components/shared/tint'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/i18n'
import { priorityLabel, PRIORITY_ORDER, statusLabel, STATUS_ORDER, typeLabel, TYPE_ORDER } from '@/lib/labels'
import { NewTaskDialog } from './NewTaskDialog'
import { TaskBoardView } from './TaskBoardView'
import { TaskBulkBar } from './TaskBulkBar'
import { TaskListView, type TaskSelection } from './TaskListView'
import { commands } from '@/api/bindings'
import { cn } from '@/lib/utils'
import { useCategories, useCategoryList } from '@/api/categories'
import { useSettingsQuery, useUpdateSettings } from '@/api/settings'
import { useTaskLabels, useTaskLabelsQuery } from '@/api/tasks'
import type { DueFilter, Priority, Task, TaskFilter, TaskSortField, TaskStatus, TaskType } from '@/api/tasks'

const ALL = 'all'
const NO_TASKS: Task[] = []
type SortKey = 'due' | 'priority' | 'created' | 'updated' | 'key'
const SORT_KEYS: SortKey[] = ['due', 'priority', 'created', 'updated', 'key']
/** The filters that take several values, each kept as its own `key=value` in the URL. */
type MultiKey = 'category' | 'status' | 'type' | 'priority' | 'label'
const MULTI_KEYS: MultiKey[] = ['category', 'status', 'type', 'priority', 'label']
/** *Done* and *Won't do* (FR-TASK-ST-3). */
const CLOSED: TaskStatus[] = ['done', 'wont_do']
/** The URL keys of the filter itself; with `view`, the saved filter (FR-TASK-UI-1, D-103). */
const FILTER_KEYS = ['category', 'status', 'type', 'priority', 'label', 'due', 'sort', 'closed']
const SAVED_KEYS = ['view', ...FILTER_KEYS]

/** URL value of the Due filter -> Rust's DueFilter. */
const DUE_FILTER: Record<string, DueFilter> = { overdue: 'overdue', today: 'today', week: 'this_week', none: 'none' }
/** Newest first for the date sorts; the other sorts have one natural order in Rust. */
const DESCENDING: SortKey[] = ['created', 'updated']

/** Replaces every value of `key`. */
const setAll = (p: URLSearchParams, key: string, values: readonly string[]) => {
  p.delete(key)
  for (const v of values) p.append(key, v)
}

type Option = { value: string; label: string; dot?: React.ReactNode }

/** The Due filter: one choice. */
function FilterSelect({ value, onChange, label, options }: { value: string; onChange: (v: string) => void; label: string; options: Option[] }) {
  const t = useT()
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="min-w-32 bg-card" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" align="start">
        <SelectItem value={ALL}>{t.tasks.page.all(label)}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.dot}
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** The sort, small and quiet: it sits on the list's top row and above the board's columns. */
function SortSelect({ value, onChange }: { value: SortKey; onChange: (v: SortKey) => void }) {
  const tp = useT().tasks.page
  return (
    <Select value={value} onValueChange={(v) => onChange(v as SortKey)}>
      <SelectTrigger
        size="sm"
        aria-label={tp.sortBy}
        className="border-transparent bg-transparent text-xs text-muted-foreground hover:text-foreground dark:bg-transparent dark:hover:bg-transparent"
      >
        {tp.sort}
        <span className="font-medium text-foreground">
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent position="popper" align="end">
        {SORT_KEYS.map((k) => (
          <SelectItem key={k} value={k}>
            {tp.sortOptions[k]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** FR-TASK-UI-1: a filter with checkboxes. Nothing ticked is no filter; a task matches any ticked value. */
function MultiFilter({ values, onChange, label, options }: { values: string[]; onChange: (v: string[]) => void; label: string; options: Option[] }) {
  const tp = useT().tasks.page
  const one = values.length === 1 ? options.find((o) => o.value === values[0]) : undefined
  // Kept in the options' order, so the same choice is always the same URL.
  const toggle = (value: string, on: boolean) =>
    onChange(options.map((o) => o.value).filter((v) => (v === value ? on : values.includes(v))))
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className="flex h-8 min-w-32 items-center justify-between gap-1.5 rounded-lg border border-input bg-card py-2 pr-2 pl-2.5 text-sm whitespace-nowrap outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50"
        >
          <span className="flex items-center gap-1.5">
            {one ? (
              <>
                {one.dot}
                {one.label}
              </>
            ) : values.length > 0 ? (
              tp.picked(label, values.length)
            ) : (
              tp.all(label)
            )}
          </span>
          <ChevronDown className="size-4 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60 gap-1 p-1">
        <div className="flex gap-1 border-b pb-1">
          <Button variant="ghost" size="sm" className="flex-1" disabled={values.length === options.length} onClick={() => onChange(options.map((o) => o.value))}>
            {tp.selectAll}
          </Button>
          <Button variant="ghost" size="sm" className="flex-1" disabled={values.length === 0} onClick={() => onChange([])}>
            {tp.clearAll}
          </Button>
        </div>
        <div className="max-h-72 overflow-y-auto">
          {options.map((o) => (
            <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent">
              <Checkbox checked={values.includes(o.value)} onCheckedChange={(c) => toggle(o.value, c === true)} />
              {o.dot}
              <span className="truncate">{o.label}</span>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

export default function TasksPage() {
  const categoriesQuery = useCategories()
  const categories = useCategoryList()
  const labelsQuery = useTaskLabelsQuery()
  const labels = useTaskLabels()
  const saved = useSettingsQuery().data?.taskFilter ?? ''
  const updateSettings = useUpdateSettings()
  const [params, setParams] = useSearchParams()
  const t = useT()
  const tp = t.tasks.page

  // FR-TASK-UI-1, D-103: a URL without a filter of its own (Tasks from the menu, Back from a task)
  // shows the saved filter; a link that brings its own filter (Home, a category) shows that one.
  const ownFilter = SAVED_KEYS.some((k) => params.has(k))
  const shown = useMemo(() => {
    if (ownFilter || !saved) return params
    const p = new URLSearchParams(saved)
    for (const k of ['q', 'new']) {
      const v = params.get(k)
      if (v !== null) p.set(k, v)
    }
    return p
  }, [params, ownFilter, saved])

  // The ticked values still offered: a deleted category or a label no task has any more drops out
  // once its list has loaded.
  const offeredOnly = (key: MultiKey, offered: readonly string[] | null) => {
    const v = shown.getAll(key)
    return offered ? v.filter((x) => offered.includes(x)) : v
  }
  const view = shown.get('view') === 'board' ? 'board' : 'list'
  const category = offeredOnly('category', categoriesQuery.isSuccess ? categories.map((c) => c.id) : null)
  const status = offeredOnly('status', STATUS_ORDER) as TaskStatus[]
  const type = offeredOnly('type', TYPE_ORDER) as TaskType[]
  const priority = offeredOnly('priority', PRIORITY_ORDER) as Priority[]
  const label = offeredOnly('label', labelsQuery.isSuccess ? labels : null)
  const due = shown.get('due') ?? ALL
  const q = shown.get('q') ?? ''
  // FR-TASK-UI-1, D-111: with statuses ticked, *Show closed* is on exactly when both closed ones
  // are ticked; with none ticked (every status) it decides by itself.
  const showClosed = status.length ? CLOSED.every((s) => status.includes(s)) : shown.get('closed') === '1'
  const picked: Record<MultiKey, string[]> = { category, status, type, priority, label }
  const sort = SORT_KEYS.find((k) => k === shown.get('sort')) ?? 'due'
  const newOpen = shown.get('new') === '1'

  /** Changes the URL. A change to the filter or the view is also saved; the search text and the
   *  new-task dialog are not. The URL then always holds the whole filter, so it no longer
   *  falls back to the saved one. */
  const change = (edit: (p: URLSearchParams) => void, save: boolean) => {
    const next = new URLSearchParams(shown)
    // A value no longer offered (a deleted category) leaves the URL and the saved filter too.
    for (const k of MULTI_KEYS) setAll(next, k, picked[k])
    edit(next)
    if (!SAVED_KEYS.some((k) => next.has(k))) next.set('view', view)
    setParams(next, { replace: true })
    if (!save) return
    const text = new URLSearchParams([...next].filter(([k]) => SAVED_KEYS.includes(k))).toString()
    if (text !== saved) updateSettings({ taskFilter: text })
  }
  const set = (key: string, value: string | null) =>
    change((p) => {
      if (value === null || value === ALL || value === '') p.delete(key)
      else p.set(key, value)
    }, SAVED_KEYS.includes(key))
  const setMany = (key: MultiKey) => (values: string[]) => change((p) => setAll(p, key, values), true)
  // D-111: the Status filter and *Show closed* follow each other.
  const setStatus = (values: string[]) =>
    change((p) => {
      setAll(p, 'status', values)
      if (values.length === 0) return
      if (CLOSED.every((s) => values.includes(s))) p.set('closed', '1')
      else p.delete('closed')
    }, true)
  const setShowClosed = (on: boolean) =>
    change((p) => {
      if (on) p.set('closed', '1')
      else p.delete('closed')
      // Nothing ticked is every status: the switch alone shows or hides the closed ones.
      if (status.length > 0) setAll(p, 'status', STATUS_ORDER.filter((s) => (CLOSED.includes(s) ? on : status.includes(s))))
    }, true)

  // Rust filters and sorts. The board keeps closed tasks so its Done column can still receive drops.
  const filter: TaskFilter = {
    categoryIds: category.length ? category : null,
    statuses: status.length ? status : null,
    includeClosed: view === 'board' || showClosed,
    types: type.length ? type : null,
    priorities: priority.length ? priority : null,
    labels: label.length ? label : null,
    due: DUE_FILTER[due] ?? null,
    text: q.trim() || null,
    sort: sort as TaskSortField,
    descending: DESCENDING.includes(sort),
  }
  // Same query as useTasks(filter), but keeps the previous result while a new filter loads (no flicker while typing).
  const visible = useQuery({
    queryKey: ['tasks', 'list', filter],
    queryFn: () => commands.listTasks(filter),
    placeholderData: keepPreviousData,
  }).data ?? NO_TASKS

  const filtersActive = [category, status, type, priority, label].some((v) => v.length > 0) || due !== ALL || q !== ''
  // The default filter: nothing filtered, by due date, closed hidden, in the view shown now.
  const filtered = (k: string) => (MULTI_KEYS.some((m) => m === k) ? picked[k as MultiKey].length > 0 : shown.has(k))
  const atDefault = !FILTER_KEYS.some(filtered) && q === ''
  const applyDefaultFilter = () =>
    change((p) => {
      for (const k of [...FILTER_KEYS, 'q']) p.delete(k)
    }, true)

  const [manualOpen, setManualOpen] = useState(false)
  const sortSelect = <SortSelect value={sort} onChange={(v) => set('sort', v === 'due' ? null : v)} />

  // FR-TASK-UI-7: the ticked tasks. A task that leaves the list (a filter, closing, deleting) leaves
  // the selection too, so no hidden task is ever changed. `anchor` is the last ticked row, the
  // start of a Shift+click range.
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const [anchor, setAnchor] = useState<string | null>(null)
  const [listed, setListed] = useState(visible)
  if (listed !== visible) {
    setListed(visible)
    const onList = new Set(visible.map((t) => t.id))
    if ([...selected].some((id) => !onList.has(id))) setSelected(new Set([...selected].filter((id) => onList.has(id))))
  }
  const ticked = useMemo(() => visible.filter((t) => selected.has(t.id)), [visible, selected])
  const selection: TaskSelection = {
    selected,
    toggle: (id, range) => {
      const from = range && anchor ? visible.findIndex((t) => t.id === anchor) : -1
      const to = visible.findIndex((t) => t.id === id)
      const ids = from >= 0 && to >= 0 ? visible.slice(Math.min(from, to), Math.max(from, to) + 1).map((t) => t.id) : [id]
      // From the latest selection, so quick clicks in a row all count.
      setSelected((s) => {
        const on = !s.has(id)
        const next = new Set(s)
        for (const i of ids) {
          if (on) next.add(i)
          else next.delete(i)
        }
        return next
      })
      setAnchor(id)
    },
    toggleAll: () => setSelected(ticked.length === visible.length ? new Set() : new Set(visible.map((t) => t.id))),
  }
  const clearSelection = () => {
    setSelected(new Set())
    setAnchor(null)
  }

  return (
    // Room under the list for the selection bar.
    <div className={cn(view === 'list' && ticked.length > 0 && 'pb-20')}>
      <PageHeader
        icon={CircleCheckBig}
        tint="green"
        title={t.common.nav.tasks}
        description={tp.count(visible.length, filtersActive)}
        actions={
          <>
            <ToggleGroup
              type="single"
              variant="outline"
              value={view}
              onValueChange={(v) => v && set('view', v)}
              aria-label={tp.view}
            >
              <ToggleGroupItem value="list" aria-label={tp.listView}>
                <List /> {tp.list}
              </ToggleGroupItem>
              <ToggleGroupItem value="board" aria-label={tp.boardView}>
                <KanbanSquare /> {tp.board}
              </ToggleGroupItem>
            </ToggleGroup>
            <Button onClick={() => setManualOpen(true)}>
              <Plus /> {t.common.newTask}
            </Button>
          </>
        }
      />

      {/* Filters: search, category, status, type, priority, label, due, Show closed (FR-TASK-UI-1/2, D-103); the sort is on the list's top row and above the board */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-8 bg-card pl-8" placeholder={tp.search} value={q} onChange={(e) => set('q', e.target.value)} />
        </div>
        <MultiFilter
          values={category}
          onChange={setMany('category')}
          label={t.common.category}
          options={categories.map((p) => ({ value: p.id, label: p.name, dot: <CategoryDot color={p.color} className="size-2" /> }))}
        />
        <MultiFilter values={status} onChange={setStatus} label={t.common.status} options={STATUS_ORDER.map((s) => ({ value: s, label: statusLabel(s) }))} />
        <MultiFilter values={type} onChange={setMany('type')} label={t.common.type} options={TYPE_ORDER.map((ty) => ({ value: ty, label: typeLabel(ty), dot: <TaskTypeIcon type={ty} /> }))} />
        <MultiFilter values={priority} onChange={setMany('priority')} label={t.common.priority} options={PRIORITY_ORDER.map((p) => ({ value: p, label: priorityLabel(p) }))} />
        <MultiFilter values={label} onChange={setMany('label')} label={tp.label} options={labels.map((l) => ({ value: l, label: l }))} />
        <FilterSelect value={due} onChange={(v) => set('due', v)} label={tp.due} options={Object.entries(tp.dueOptions).map(([value, l]) => ({ value, label: l }))} />
        {/* FR-TASK-ST-3: closed tasks hidden by default */}
        <label className="ml-1 flex items-center gap-2 text-sm whitespace-nowrap text-muted-foreground">
          <Switch checked={showClosed} onCheckedChange={setShowClosed} />
          {tp.showClosed}
        </label>
        <Button variant="ghost" size="sm" disabled={atDefault} title={tp.defaultHint} onClick={applyDefaultFilter}>
          <RotateCcw /> {tp.useDefault}
        </Button>
      </div>

      {view === 'board' ? (
        <>
          <div className="mb-2 flex justify-end">{sortSelect}</div>
          <TaskBoardView tasks={visible} categories={categories} showClosed={showClosed} />
        </>
      ) : visible.length === 0 ? (
        <EmptyState icon={SearchX} title={tp.noMatch}>
          {tp.emptyHint(filtersActive, showClosed)}
        </EmptyState>
      ) : (
        <TaskListView tasks={visible} categories={categories} selection={selection} sort={sortSelect} />
      )}
      {view === 'list' && ticked.length > 0 && <TaskBulkBar tasks={ticked} categories={categories} allLabels={labels} onClear={clearSelection} />}

      <NewTaskDialog
        open={newOpen || manualOpen}
        onOpenChange={(o) => {
          setManualOpen(o)
          if (!o) set('new', null)
        }}
        defaultCategoryId={category.length === 1 ? category[0] : undefined}
      />
    </div>
  )
}
