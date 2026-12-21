// D-106 probe: the Knowledge tab (and Ctrl+K › Knowledge) leads back to the last Knowledge screen,
// with the left panel and the scroll positions as they were left; from inside Knowledge it opens the
// overview, and links meant for the overview (Home's *Pages*) still open it. Run on the dev seed:
//   PROBE_AFTER=10 PROBE_EXIT=60 scripts/ui-probe.sh scripts/probes/knowledge-return.js
// A restart forgets it all: a fresh start's tab leads to /knowledge (the first line).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '(none)')
const type = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
const tab = (name) => [...document.querySelectorAll('header nav a')].find((a) => text(a) === name)
const aside = () => document.querySelector('aside')
const treeBox = () => aside()?.querySelector('.overflow-y-auto')
const where = () => location.pathname + location.search
const panelState = () => {
  const a = aside()
  if (!a) return 'no panel'
  const folded = [...a.querySelectorAll('button.font-semibold svg')].filter((v) => /chevron-right/.test(v.getAttribute('class'))).length
  return `search "${a.querySelector('input').value}" · not checked ${a.querySelector('[role="checkbox"]').getAttribute('aria-checked')} · folded ${folded} · tree scroll ${treeBox()?.scrollTop} · window scroll ${Math.round(scrollY)}`
}
;(async () => {
  try {
    report('fresh start, Knowledge tab leads to: ' + tab('Knowledge').getAttribute('href'))
    tab('Knowledge').click(); await sleep(1200)
    // Fold the first category, scroll the tree, then open the longest page and scroll it.
    const toggle = aside().querySelector('button.font-semibold')
    report('fold button: ' + text(toggle) + ' · icon ' + toggle.querySelector('svg').getAttribute('class'))
    toggle.click(); await sleep(400)
    const box = treeBox()
    report('tree box ' + box.scrollHeight + ' / ' + box.clientHeight)
    box.scrollTop = 60; await sleep(300)
    // A long page (in the probe's own data folder), so the window scrolls.
    const cats = await window.__TAURI_INTERNALS__.invoke('list_categories', { includeArchived: false })
    const body = Array.from({ length: 60 }, (_, i) => `## Part ${i + 1}\n\nSome words about part ${i + 1}.`).join('\n\n')
    const longest = await window.__TAURI_INTERNALS__.invoke('create_page', { input: { categoryId: cats.find((c) => c.isGeneral).id, title: 'Probe long page', body } })
    await sleep(800)
    history.pushState({}, '', '/knowledge/' + longest.id); dispatchEvent(new PopStateEvent('popstate')); await sleep(1500)
    report('page height ' + document.documentElement.scrollHeight + ' window ' + innerHeight)
    scrollTo(0, 300); await sleep(400)
    const page = [...aside().querySelectorAll('a[href^="/knowledge/"]')].find((a) => !a.getAttribute('href').includes(longest.id))
    const left = where()
    report('left at ' + left + ' | ' + panelState())
    tab('Tasks').click(); await sleep(1200)
    report('on Tasks, window scroll ' + Math.round(scrollY) + ' | Knowledge tab leads to: ' + tab('Knowledge').getAttribute('href'))
    tab('Knowledge').click(); await sleep(1500)
    report('back via the tab: ' + where() + (where() === left ? ' (same)' : ' (DIFFERENT)') + ' | ' + panelState())
    report('@@back')
    await sleep(1200)
    tab('Knowledge').click(); await sleep(1200)
    report('tab again inside Knowledge: ' + where() + ' | ' + panelState())
    // Ctrl+K › Knowledge from another screen.
    report('opening ' + page.getAttribute('href'))
    ;[...aside().querySelectorAll('a')].find((a) => a.getAttribute('href') === page.getAttribute('href')).click(); await sleep(1000)
    const second = where()
    tab('Glossary').click(); await sleep(1000)
    window.__cairn.getState().setCommandOpen(true); await sleep(600)
    const item = [...document.querySelectorAll('[cmdk-item]')].find((i) => text(i) === 'Knowledge')
    item.click(); await sleep(1300)
    report('Ctrl+K › Knowledge: ' + where() + (where() === second ? ' (the last page)' : ' (DIFFERENT from ' + second + ')'))
    // Home's Pages count is an overview link.
    tab('Home').click(); await sleep(1200)
    const pages = [...document.querySelectorAll('main a[href="/knowledge"]')][0]
    pages?.click(); await sleep(1200)
    report("Home's Pages count: " + where())
    // The search text is kept too.
    type(aside().querySelector('input'), longest.title.split(' ')[0]); await sleep(1200)
    tab('Tasks').click(); await sleep(800)
    tab('Knowledge').click(); await sleep(1200)
    report('search after Tasks and back: ' + panelState())
    // Any Knowledge screen counts: New page.
    history.pushState({}, '', '/knowledge/new'); dispatchEvent(new PopStateEvent('popstate')); await sleep(1000)
    tab('Tasks').click(); await sleep(800)
    report('after New page, the tab leads to: ' + tab('Knowledge').getAttribute('href'))
  } catch (e) { report('error: ' + e + ' ' + (e.stack ?? '')) }
  report('@@end')
})()
