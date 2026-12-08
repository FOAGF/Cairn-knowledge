// D-105 probe: task links in the New task dialog (UI-TASK-1), the rules checked on pick
// (FR-TASK-LN-4) and *Add sub-task* on a task page (UI-TASK-2). Run on a fresh seeded folder (it
// creates tasks and links):
//   CAIRN_DATA_DIR=$(mktemp -d)/data PROBE_AFTER=10 PROBE_EXIT=60 scripts/ui-probe.sh scripts/probes/new-task-links.js
// Reports the chips (red ones marked), the reasons, whether *Create task* is enabled, the links saved
// with the new task, where *Add sub-task* shows, the task page picker holding back a pick that
// breaks a rule, and a chip turning red when another window takes the link meanwhile. `@@red`
// marks the moment worth a screenshot (a PROBE_DRIVER can take it).
// `window.top` is a browser global, so the dialog helper is not called `top`.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const invoke = (c, a) => window.__TAURI_INTERNALS__.invoke(c, a)
const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '(none)')
const go = async (url) => { history.pushState({}, '', url); dispatchEvent(new PopStateEvent('popstate')); await sleep(1300) }
const press = (el) => { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerType: 'mouse' })); el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerType: 'mouse' })) }
const dialogs = () => [...document.querySelectorAll('[role="dialog"]')]
const dialog = (title) => dialogs().find((d) => text(d.querySelector('h2')) === title)
const btn = (root, t) => [...(root?.querySelectorAll('button') ?? [])].find((b) => text(b) === t)
const type = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
const chips = () => [...(dialog('New task')?.querySelectorAll('button[aria-label^="Don’t link"]') ?? [])].map((b) => text(b.parentElement) + (b.parentElement.hasAttribute('data-invalid') ? ' [red]' : ''))
const state = () => 'chips: ' + chips().join(' | ') + ' || reasons: ' + text(dialog('New task')?.querySelector('[role="alert"]')) + ' || create enabled: ' + !btn(dialog('New task'), 'Create task')?.disabled
// Opens the picker from `root`, picks `key` as `kindLabel`, and reports any reason shown.
async function pick(root, kindLabel, key, add = true) {
  btn(root, 'Add link').click(); await sleep(500)
  const p = dialog('Add link')
  press(p.querySelector('button[aria-label="Type"]')); await sleep(400)
  ;[...document.querySelectorAll('[role="option"]')].find((o) => text(o).startsWith(kindLabel)).click(); await sleep(300)
  type(p.querySelector('input'), key); await sleep(900)
  const row = [...p.querySelectorAll('ul button')].find((b) => text(b).startsWith(key))
  if (!row) return 'not offered'
  row.click(); await sleep(300)
  const said = 'reason: ' + text(p.querySelector('[role="alert"]')) + ' | add enabled: ' + !btn(p, 'Add link').disabled
  if (add && !btn(p, 'Add link').disabled) btn(p, 'Add link').click()
  else btn(p, 'Cancel').click()
  await sleep(500)
  return said
}
;(async () => {
  try {
    const roles = await invoke('task_link_roles')
    const busy = new Set([...roles.withParent, ...roles.withSubtasks])
    const free = (await invoke('list_tasks', { filter: { includeClosed: true } })).filter((x) => !busy.has(x.id))
    const [p, r, q, y, z] = free
    report('free tasks: ' + [p, r, q, y, z].map((t) => t.key).join(','))
    await go('/tasks?new=1')
    await pick(dialog('New task'), 'Is sub-task of', p.key)
    await pick(dialog('New task'), 'Relates to', r.key)
    report('two links: ' + state())
    report('pick parent-of while a sub-task: ' + (await pick(dialog('New task'), 'Is parent of', q.key)))
    report('three links: ' + state())
    report('@@red')
    await sleep(1300)
    dialog('New task').querySelector(`button[aria-label="Don’t link ${q.key}"]`).click(); await sleep(400)
    report('red one removed: ' + state())
    type(document.querySelector('#new-task-title'), 'Probe linked'); await sleep(200)
    btn(dialog('New task'), 'Create task').click(); await sleep(1500)
    const t = (await invoke('list_tasks', { filter: { text: 'Probe linked', includeClosed: true } }))[0]
    const ls = await invoke('list_task_links', { taskId: t.id })
    report('created ' + t.key + ' at ' + location.pathname + ' | links: ' + ls.map((l) => l.type + ':' + (l.fromTaskId === t.id ? 'from' : 'to')).join(','))
    report('sub-task page has Add sub-task: ' + !!btn(document, 'Add sub-task'))
    report('task page, sub-task picks parent-of: ' + (await pick(document, 'Is parent of', y.key, true)) + ' | links now: ' + (await invoke('list_task_links', { taskId: t.id })).length)
    await go('/tasks/' + p.key)
    report('parent page has Add sub-task: ' + !!btn(document, 'Add sub-task'))
    btn(document, 'Add sub-task').click(); await sleep(700)
    report('Add sub-task opens with: ' + state() + ' | category: ' + text(dialog('New task').querySelector('button[role="combobox"]')))
    btn(dialog('New task'), 'Cancel').click(); await sleep(400)
    // Another window gives y a parent while the dialog has "Parent of y": the chip turns red.
    await go('/tasks?new=1')
    await pick(dialog('New task'), 'Is parent of', y.key)
    report('before the change elsewhere: ' + state())
    await invoke('add_task_link', { linkType: 'parent', fromTaskId: z.id, toTaskId: y.id }); await sleep(1500)
    report('after the change elsewhere: ' + state())
  } catch (e) { report('error: ' + e + ' ' + (e.stack ?? '')) }
  report('@@end')
})()
