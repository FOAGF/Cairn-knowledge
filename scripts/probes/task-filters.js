// D-103 probe: the Tasks filters that take several values, and the saved filter (FR-TASK-UI-1).
// Run twice on the same seeded data folder (and the same XDG folders); the second run checks that
// the filter comes back after a restart:
//   d=$(mktemp -d); export CAIRN_DATA_DIR=$d/data XDG_DATA_HOME=$d/xdg XDG_CACHE_HOME=$d/cache
//   PROBE_AFTER=8 PROBE_EXIT=60 scripts/ui-probe.sh scripts/probes/task-filters.js
//   PROBE_AFTER=8 PROBE_EXIT=25 scripts/ui-probe.sh scripts/probes/task-filters.js
// The first run leaves one category saved; a run that finds it there is the second.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const invoke = (cmd, args) => window.__TAURI_INTERNALS__.invoke(cmd, args)
const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '(none)')
const trigger = (name) => document.querySelector(`button[aria-label="${name}"]`)
const pop = () => document.querySelector('[data-slot="popover-content"]')
const popButton = (t) => [...(pop()?.querySelectorAll('button') ?? [])].find((b) => text(b) === t)
const box = (label) => [...(pop()?.querySelectorAll('label') ?? [])].find((l) => text(l) === label)?.querySelector('[role="checkbox"]')
const rows = () => [...document.querySelectorAll('li button[role="checkbox"][aria-label^="Select "]')].map((b) => b.getAttribute('aria-label').slice(7))
const defaultBtn = () => [...document.querySelectorAll('button')].find((b) => text(b) === 'Use default filter')
const saved = async () => (await invoke('get_settings')).taskFilter
const go = async (url) => {
  history.pushState({}, '', url)
  dispatchEvent(new PopStateEvent('popstate'))
  await sleep(1200)
}
const filters = () => ['Category', 'Status', 'Type', 'Priority', 'Label', 'Due'].map((n) => text(trigger(n))).join(' | ')
const open = async (name) => {
  trigger(name).click()
  await sleep(300)
}
const close = async () => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await sleep(300)
}
// The keys the backend gives for a filter, to compare with the rows shown.
const expect = async (filter) => (await invoke('list_tasks', { filter })).map((t) => t.key).sort().join(',')

;(async () => {
  try {
    const cats = await invoke('list_categories', { includeArchived: true })
    const before = await saved()
    if (before.includes('category=')) {
      // Stage 2: after a restart.
      await go('/tasks')
      report('stage 2, saved: ' + before)
      report('filters: ' + filters())
      const want = await expect({ categoryIds: new URLSearchParams(before).getAll('category') })
      report('rows match the saved category: ' + (rows().sort().join(',') === want) + ' (' + rows().length + ')')
      await go('/tasks?status=in_progress&status=blocked')
      report("Home's Active link: " + filters() + ' | saved unchanged: ' + ((await saved()) === before))
      return
    }

    await go('/tasks')
    report('categories: ' + cats.length + ' | saved at start: "' + before + '"')
    report('filters: ' + filters() + ' | default disabled: ' + defaultBtn()?.disabled)

    // Category: select all, clear all, then two.
    await open('Category')
    report('category list: ' + pop()?.querySelectorAll('[role="checkbox"]').length + ' boxes, clear disabled: ' + popButton('Clear all')?.disabled)
    popButton('Select all').click()
    await sleep(500)
    report('select all: ' + text(trigger('Category')) + ' | ticked: ' + pop().querySelectorAll('[role="checkbox"][data-state="checked"]').length + ' | select all disabled: ' + popButton('Select all')?.disabled)
    popButton('Clear all').click()
    await sleep(500)
    report('clear all: ' + text(trigger('Category')) + ' | url: ' + location.search)
    box(cats[0].name).click()
    await sleep(300)
    report('one ticked: ' + text(trigger('Category')))
    box(cats[1].name).click()
    await sleep(800)
    report('two ticked: ' + text(trigger('Category')) + ' | url: ' + decodeURIComponent(location.search))
    await close()
    let want = await expect({ categoryIds: [cats[0].id, cats[1].id] })
    report('rows match categories 1+2: ' + (rows().sort().join(',') === want) + ' (' + rows().length + ')')

    // Status: In progress + Blocked.
    await open('Status')
    box('In progress').click()
    await sleep(200)
    box('Blocked').click()
    await sleep(800)
    await close()
    want = await expect({ categoryIds: [cats[0].id, cats[1].id], statuses: ['in_progress', 'blocked'] })
    report('status: ' + text(trigger('Status')) + ' | rows match: ' + (rows().sort().join(',') === want) + ' (' + rows().length + ')')
    const kept = await saved()
    report('saved: ' + decodeURIComponent(kept))

    // A link with its own filter shows it and leaves the saved one alone.
    await go('/tasks?due=overdue')
    report('link ?due=overdue: ' + filters() + ' | saved unchanged: ' + ((await saved()) === kept))
    // Typing in the search box after a link is not saved either.
    const search = document.querySelector('input[placeholder="Search tasks"]')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(search, 'zz')
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await sleep(800)
    report('search typed: saved unchanged: ' + ((await saved()) === kept))

    // Tasks from the menu: the saved filter.
    await go('/tasks')
    report('from the menu: ' + filters() + ' | search: "' + document.querySelector('input[placeholder="Search tasks"]').value + '"')

    // The board keeps the filter, and the view is saved.
    document.querySelector('[aria-label="Board view"]').click()
    await sleep(800)
    report('board: ' + filters() + ' | saved: ' + decodeURIComponent(await saved()))

    // Use default filter.
    defaultBtn().click()
    await sleep(800)
    report('default: ' + filters() + ' | saved: "' + (await saved()) + '" | button disabled: ' + defaultBtn()?.disabled + ' | url: ' + location.search)
    await go('/tasks')
    report('from the menu after default: ' + filters() + ' | board: ' + !!document.querySelector('[aria-label="Board view"][data-state="on"]'))

    document.querySelector('[aria-label="List view"]').click()
    await sleep(300)

    // D-111: the Status filter and Show closed follow each other.
    const closedSwitch = () => [...document.querySelectorAll('label')].find((l) => text(l) === 'Show closed')?.querySelector('[role="switch"]')
    const closedState = () => 'switch ' + closedSwitch()?.dataset.state + ', status ' + (new URLSearchParams(location.search).getAll('status').join('+') || 'none')
    const flip = async () => {
      closedSwitch().click()
      await sleep(700)
    }
    const tick = async (name) => {
      await open('Status')
      box(name).click()
      await sleep(700)
      await close()
    }
    await flip()
    want = await expect({ includeClosed: true })
    report('show closed on, no status ticked: ' + closedState() + ' | rows match all tasks: ' + (rows().sort().join(',') === want) + ' (' + rows().length + ')')
    await tick('To do')
    report('To do ticked: ' + closedState())
    await flip()
    want = await expect({ statuses: ['todo', 'done', 'wont_do'] })
    report('show closed on: ' + closedState() + ' | rows match: ' + (rows().sort().join(',') === want) + ' (' + rows().length + ')')
    await tick('Done')
    report('Done unticked: ' + closedState())
    await tick('Done')
    report('Done ticked again: ' + closedState() + ' | saved: ' + decodeURIComponent(await saved()))
    await flip()
    report('show closed off: ' + closedState())
    await tick('To do')
    report('To do unticked: ' + closedState() + ' | default disabled: ' + defaultBtn()?.disabled)

    // Leave one category saved for stage 2.
    await open('Category')
    box(cats[0].name).click()
    await sleep(800)
    await close()
    report('left for stage 2: ' + decodeURIComponent(await saved()))
  } catch (e) {
    report('error: ' + e + ' ' + (e.stack ?? ''))
  }
})()
