// D-110 probe: *Fork* in the conversation menu (FR-LLM-AS-16), with the mock LLM
// (`scripts/mock_llm.py`, port `window.MOCK_LLM_PORT`, default 5298; prepend
// `window.MOCK_LLM_PORT = N;` for another):
//   python3 -I scripts/mock_llm.py 5298 &          # then
//   CAIRN_DATA_DIR=$(mktemp -d)/data PROBE_AFTER=10 PROBE_EXIT=90 scripts/ui-probe.sh scripts/probes/fork-conversation.js
// Makes a conversation with an answer and a proposed task still waiting for Confirm, forks it from
// the list's menu and reports: the list, the copy opened, its card closed (the original's still
// open), the line where the copy ends, the total ("Since the fork", only after a new reply), and
// the menu of an archived conversation. `@@fork` marks the moment worth a screenshot.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const invoke = (c, a) => window.__TAURI_INTERNALS__.invoke(c, a)
const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '(none)')
const go = async (url) => { history.pushState({}, '', url); dispatchEvent(new PopStateEvent('popstate')); await sleep(1300) }
const rows = () => [...document.querySelectorAll('aside li')].map((li) => text(li.querySelector('button span span')))
const total = () => text(document.querySelector('[data-conversation-tokens]'))
const cardButtons = () => [...document.querySelectorAll('main fieldset button')].map(text).filter((b) => /^(Confirm|Reject|Edit)/.test(b)).join(', ') || '(none)'
// Radix menus open on pointer and keyboard events, not on click().
const openMenu = async (title) => {
  const li = [...document.querySelectorAll('aside li')].find((x) => text(x.querySelector('button span span')) === title)
  const trigger = li?.querySelector('button[aria-label="Conversation menu"]')
  trigger?.focus()
  trigger?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  await sleep(500)
  return [...document.querySelectorAll('[role="menuitem"]')]
}
;(async () => {
  try {
    const port = window.MOCK_LLM_PORT ?? 5298
    const provider = await invoke('create_provider', { input: { name: 'Mock LLM', kind: 'openai_compatible', endpoint: `http://127.0.0.1:${port}/v1`, auth: 'none' } })
    const model = await invoke('create_model', { input: { providerId: provider.id, name: 'mock-model', label: 'Mock', format: 'chat_completions', vision: true, webSearch: false } })
    await invoke('update_settings', { patch: { defaultModelId: model.id } })
    const conv = await invoke('create_conversation', { input: { title: 'Hoses', scopeCategoryIds: [] } })
    const ask = async (conversationId, text) => {
      const started = await invoke('send_message', { input: { conversationId, text, modelId: model.id, effort: null, uploadId: null, web: false } })
      let m = null
      for (let i = 0; i < 80 && !(m?.answer || m?.proposal || m?.error); i++) { await sleep(500); m = (await invoke('list_messages', { conversationId })).find((x) => x.id === started.assistantMessageId) }
      await sleep(800)
      return m
    }
    await ask(conv.id, 'What is a cairn?')
    await ask(conv.id, 'Create a task to order a spare hose for the truck')
    await go('/assistant/' + conv.id); await sleep(1500)
    report('the original: card buttons ' + cardButtons() + ' | total ' + total())
    const items = await openMenu('Hoses')
    report('menu: ' + items.map(text).join(', '))
    items.find((i) => text(i) === 'Fork')?.click(); await sleep(2500)
    const all = await invoke('list_conversations')
    const copy = all.find((c) => c.title === 'Hoses (fork)')
    report('list: ' + rows().join(' | ') + ' || opened: ' + (location.pathname === '/assistant/' + copy?.id ? 'the copy' : location.pathname))
    report('the copy: card buttons ' + cardButtons() + ' | rejected shown: ' + /Rejected/.test(text(document.querySelector('main fieldset'))) + ' | messages ' + document.querySelectorAll('main fieldset > div').length)
    report('fork line: ' + text(document.querySelector('[data-fork-point]')) + ' | total ' + total())
    await ask(copy.id, 'What is a cairn?'); await sleep(1500)
    report('after a reply in the fork: total ' + total() + ' | fork line then ' + (document.querySelector('[data-fork-point]')?.nextElementSibling ? 'messages follow' : 'nothing follows'))
    // A copied reply run again in the fork is the fork's own: it counts, and the line stays single.
    const first = (await invoke('list_messages', { conversationId: copy.id })).find((m) => m.role === 'assistant')
    await invoke('retry_chat_job', { messageId: first.id, modelId: model.id })
    for (let i = 0, m = null; i < 80 && !m?.answer; i++) { await sleep(500); m = (await invoke('list_messages', { conversationId: copy.id })).find((x) => x.id === first.id) }
    await sleep(1500)
    const line = document.querySelector('[data-fork-point]')
    report('a copied reply run again: total ' + total() + ' | fork lines ' + document.querySelectorAll('[data-fork-point]').length + ' | copied now ' + (await invoke('list_messages', { conversationId: copy.id })).map((m) => (m.copied ? 'c' : 'o')).join('') + ' | messages under the line ' + (line ? [...line.parentElement.children].slice([...line.parentElement.children].indexOf(line) + 1).filter((e) => e.tagName === 'DIV').length : -1))
    report('@@fork')
    await sleep(1500)
    await go('/assistant/' + conv.id); await sleep(1500)
    report('the original again: card buttons ' + cardButtons() + ' | total ' + total() + ' | fork line ' + text(document.querySelector('[data-fork-point]')))
    // An archived conversation can be forked too.
    await invoke('archive_conversation', { id: conv.id }); await sleep(1500)
    const archivedItems = await openMenu('Hoses')
    report('archived menu: ' + archivedItems.map(text).join(', '))
    archivedItems.find((i) => text(i) === 'Fork')?.click(); await sleep(2500)
    const after = await invoke('list_conversations')
    report('conversations: ' + after.map((c) => c.title + (c.archivedAt ? ' [archived]' : '')).join(' | '))
  } catch (e) { report('error: ' + (e?.message ?? JSON.stringify(e)) + ' ' + (e?.stack ?? '')) }
  report('@@end')
})()
