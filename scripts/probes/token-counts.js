// D-109 probe: the token counts under an Assistant reply and the conversation's total under the
// composer (FR-LLM-AS-15), with the mock LLM (`scripts/mock_llm.py`, port `window.MOCK_LLM_PORT`,
// default 5298; prepend `window.MOCK_LLM_PORT = N;` for another):
//   python3 -I scripts/mock_llm.py 5298 &          # then
//   CAIRN_DATA_DIR=$(mktemp -d)/data PROBE_AFTER=10 PROBE_EXIT=90 scripts/ui-probe.sh scripts/probes/token-counts.js
// The mock reports 100 tokens in and 50 out per call (plus the reasoning for the effort level), and
// 8,400 in with 6,300 of them cached for a web search. Reports the footer of a normal reply (two
// calls, nothing cached), of a web search reply ("~75% cached"), the total under the composer, and
// both again after the web reply is run again (the total counts its latest run only). `@@tokens`
// marks the moment worth a screenshot (a PROBE_DRIVER can take it).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const invoke = (c, a) => window.__TAURI_INTERNALS__.invoke(c, a)
const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '(none)')
const go = async (url) => { history.pushState({}, '', url); dispatchEvent(new PopStateEvent('popstate')); await sleep(1300) }
const footers = () => [...document.querySelectorAll('[data-tokens]')].map((el) => text(el.parentElement)).join(' || ') || '(none)'
const total = () => text(document.querySelector('[data-conversation-tokens]'))
;(async () => {
  try {
    const port = window.MOCK_LLM_PORT ?? 5298
    const provider = await invoke('create_provider', { input: { name: 'Mock LLM', kind: 'openai_compatible', endpoint: `http://127.0.0.1:${port}/v1`, auth: 'none' } })
    const model = await invoke('create_model', { input: { providerId: provider.id, name: 'mock-model', label: 'Mock', format: 'chat_completions', vision: true, webSearch: true,
      effort: { enabled: true, levels: null, defaultLevel: null, custom: null } } })
    await invoke('update_settings', { patch: { defaultModelId: model.id } })
    const conv = await invoke('create_conversation', { input: { title: 'Tokens', scopeCategoryIds: [] } })
    const ask = async (text, extra) => {
      const started = await invoke('send_message', { input: { conversationId: conv.id, text, modelId: model.id, effort: null, uploadId: null, web: false, ...extra } })
      return settle(started.assistantMessageId)
    }
    const settle = async (id) => {
      let m = null
      for (let i = 0; i < 80 && !(m?.answer || m?.error || (m?.text && m?.sentEffort != null)); i++) {
        await sleep(500)
        m = (await invoke('list_messages', { conversationId: conv.id })).find((x) => x.id === id)
      }
      await sleep(800) // the counts are stored with the last step
      m = (await invoke('list_messages', { conversationId: conv.id })).find((x) => x.id === id)
      return m
    }
    const counts = (m) => `in ${m?.inputTokens} out ${m?.outputTokens} cached ${m?.cachedTokens} reasoning ${m?.reasoningTokens}` + (m?.error ? ' error ' + JSON.stringify(m.error) : '')
    await go('/assistant/' + conv.id)
    report('before any reply: footers ' + footers() + ' | total ' + total())
    const first = await ask('What is a cairn?', { effort: 'high' })
    report('a question, high effort: ' + counts(first))
    const web = await ask('What is the latest Python release?', { web: true })
    report('a web search: ' + counts(web))
    await sleep(1500)
    report('footers: ' + footers())
    report('total: ' + total())
    report('hint: ' + (document.querySelector('[data-tokens]')?.getAttribute('title') ?? '(none)'))
    report('@@tokens')
    await sleep(1500)
    // Run again: the reply shows its latest run, and the total follows it.
    await invoke('retry_chat_job', { messageId: first.id, modelId: model.id })
    const again = await settle(first.id)
    await sleep(1500)
    report('the first reply again: ' + counts(again))
    report('footers: ' + footers())
    report('total: ' + total())
  } catch (e) { report('error: ' + (e?.message ?? JSON.stringify(e)) + ' ' + (e?.stack ?? '')) }
  report('@@end')
})()
