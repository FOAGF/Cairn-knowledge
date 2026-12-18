// D-108 probe: the duplicate check of a new task (FR-TASK-DU-1) in the New task dialog and on the
// assistant's proposed task, with the real search model and the mock LLM (`scripts/mock_llm.py`,
// port `window.MOCK_LLM_PORT`, default 5298; prepend `window.MOCK_LLM_PORT = N;` for another):
//   python3 -I scripts/mock_llm.py 5298 &          # then
//   CAIRN_DATA_DIR=$(mktemp -d)/data PROBE_AFTER=10 PROBE_EXIT=150 scripts/ui-probe.sh scripts/probes/task-duplicates.js
// Reports the *Similar tasks* list a second after typing stops (rows marked [likely]), *Link* adding
// a "Relates to" chip, an unrelated title showing no list, the list on the proposal card with the
// row still ticked, and the "likely" mark following the setting. With `CAIRN_EMBED_MODEL_DIR=` (no
// search model) the lists come from the title's words, without scores or marks. `@@dialog` and
// `@@card` mark the moments worth a screenshot (a PROBE_DRIVER can take them).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const invoke = (c, a) => window.__TAURI_INTERNALS__.invoke(c, a)
const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '(none)')
const go = async (url) => { history.pushState({}, '', url); dispatchEvent(new PopStateEvent('popstate')); await sleep(1300) }
const type = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
const dialog = () => [...document.querySelectorAll('[role="dialog"]')].find((d) => text(d.querySelector('h2')) === 'New task')
const similar = (root) => {
  const box = root?.querySelector('[data-similar-tasks]')
  if (!box) return 'no list'
  const rows = [...box.querySelectorAll('li')].map((li) => text(li) + (li.hasAttribute('data-likely') ? ' [likely]' : ''))
  return rows.join(' | ') + ' || warning: ' + text(box.querySelector('[role="status"]'))
}
const chips = () => [...(dialog()?.querySelectorAll('button[aria-label^="Don’t link"]') ?? [])].map((b) => text(b.parentElement)).join(', ') || '(none)'
;(async () => {
  try {
    const port = window.MOCK_LLM_PORT ?? 5298
    const provider = await invoke('create_provider', { input: { name: 'Mock LLM', kind: 'openai_compatible', endpoint: `http://127.0.0.1:${port}/v1`, auth: 'none' } })
    const model = await invoke('create_model', { input: { providerId: provider.id, name: 'mock-model', label: 'Mock', format: 'chat_completions', vision: true, webSearch: false } })
    await invoke('update_settings', { patch: { defaultModelId: model.id } })
    const cats = await invoke('list_categories', { includeArchived: false })
    const general = cats.find((c) => c.isGeneral)
    const other = cats.find((c) => !c.isGeneral)
    const hose = await invoke('create_task', { input: { categoryId: other.id, title: 'Order a spare hose HX-2210 for the truck' } })
    await invoke('create_task', { input: { categoryId: general.id, title: 'Replace the hose clamp on the truck', status: 'done' } })
    await invoke('create_task', { input: { categoryId: general.id, title: 'Book flights for the March site visit' } })
    // The index needs the search model; without one this gives up after a few seconds.
    let ready = false
    for (let i = 0; i < 60 && !ready; i++) {
      const p = await invoke('get_index_progress')
      ready = p.status.items > 0 && p.status.itemsReady === p.status.items && !p.running
      if (!ready && !p.running && i >= 5) { report(`index not built: ${p.status.itemsReady}/${p.status.items} ${p.error ?? ''}`); break }
      if (!ready) await sleep(2000)
    }
    if (ready) report('index ready')
    // The dialog: nothing while typing, the list a second after.
    await go('/tasks?new=1')
    type(document.querySelector('#new-task-title'), 'Buy a spare HX-2210 hose'); await sleep(400)
    report('0.4 s after typing: ' + similar(dialog()))
    await sleep(3500)
    report('after the pause: ' + similar(dialog()))
    report('@@dialog')
    await sleep(1500)
    const link = dialog().querySelector(`button[aria-label="Link ${hose.key} as related"]`)
    link?.click(); await sleep(1500)
    report('after Link: chips ' + chips() + ' || ' + similar(dialog()))
    type(document.querySelector('#new-task-title'), 'Plan the team lunch for Friday'); await sleep(4000)
    report('an unrelated title: ' + similar(dialog()) + ' | create enabled: ' + ![...dialog().querySelectorAll('button')].find((b) => text(b) === 'Create task').disabled)
    ;[...dialog().querySelectorAll('button')].find((b) => text(b) === 'Cancel').click(); await sleep(500)
    // The assistant's proposed task (the mock proposes "Order a spare HX-2210 hose").
    const conv = await invoke('create_conversation', { input: { title: 'Duplicates', scopeCategoryIds: [] } })
    const started = await invoke('send_message', { input: { conversationId: conv.id, text: 'Create a task to order a spare hose for the truck', modelId: model.id, effort: null, uploadId: null, web: false } })
    let m = null
    for (let i = 0; i < 80 && !(m?.proposal || m?.error); i++) { await sleep(500); m = (await invoke('list_messages', { conversationId: conv.id })).find((x) => x.id === started.assistantMessageId) }
    report('proposal: ' + (m?.proposal ? m.proposal.rows.map((r) => r.change.op + ' "' + r.change.title + '"').join(', ') : 'none ' + JSON.stringify(m?.error ?? null)))
    await go('/assistant/' + conv.id); await sleep(3000)
    const card = () => document.querySelector('main')
    report('card: ' + similar(card()) + ' | row ticked: ' + card().querySelector('[role="checkbox"]')?.getAttribute('aria-checked') + ' | Confirm enabled: ' + ![...card().querySelectorAll('button')].find((b) => text(b).startsWith('Confirm'))?.disabled)
    report('@@card')
    await sleep(1500)
    // The mark follows the setting.
    await go('/settings/knowledge')
    const field = document.querySelector('input[aria-label="Likely the same task"]')
    report('Settings field: ' + field?.value)
    type(field, '0.99'); await sleep(800)
    await go('/assistant/' + conv.id); await sleep(2500)
    report('with the score at 0.99: ' + similar(card()))
  } catch (e) { report('error: ' + (e?.message ?? JSON.stringify(e)) + ' ' + (e?.stack ?? '')) }
  report('@@end')
})()
