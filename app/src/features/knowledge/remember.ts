// D-106: Knowledge remembers where the user was, so the Knowledge tab leads back there. Only in
// memory, while the app runs: a restart starts on the overview with an empty left panel.
import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { useAppStore } from '@/store'

/** The left panel as it was left (UI-KN-1): the knowledge page reads it when it opens and keeps it up to date. */
export const panel = {
  filters: { query: '', tag: '', notChecked: false, showArchived: false },
  collapsed: new Set<string>(),
  treeScroll: 0,
}

/** The window's scroll position on the last Knowledge screen. */
let pageScroll = 0

/** Navigation state on the way back, so the scroll position is put back (and only then). */
export type BackState = { knowledgeBack: true }

/** Every Knowledge screen; `/knowledge/glossary` only forwards to the Glossary. */
export function isKnowledgePath(path: string): boolean {
  return (path === '/knowledge' || path.startsWith('/knowledge/')) && path !== '/knowledge/glossary'
}

/**
 * Where the Knowledge tab and Ctrl+K › Knowledge lead (UI-NAV-1): back to the last Knowledge
 * screen; from inside Knowledge, to the overview (keeping the category filter).
 */
export function useKnowledgeLink(): { to: string; state?: BackState } {
  const { pathname, search } = useLocation()
  const at = useAppStore((s) => s.knowledgeAt)
  if (isKnowledgePath(pathname) || !at) {
    const category = new URLSearchParams(search).get('category')
    return { to: isKnowledgePath(pathname) && category ? `/knowledge?category=${encodeURIComponent(category)}` : '/knowledge' }
  }
  return { to: at, state: { knowledgeBack: true } }
}

/** Called once, in the app shell: notes each Knowledge screen and its scroll position, and puts the scroll position back on the way back. */
export function useRememberKnowledge() {
  const { pathname, search, state, key } = useLocation()
  const setAt = useAppStore((s) => s.setKnowledgeAt)
  const inside = isKnowledgePath(pathname)

  useEffect(() => {
    if (inside) setAt(pathname + search)
  }, [inside, pathname, search, setAt])

  useEffect(() => {
    if (!inside) return
    // The address changes before the next screen shows, so a scroll caused by leaving (a shorter
    // screen) is not taken for the Knowledge screen's own.
    const save = () => {
      if (isKnowledgePath(window.location.pathname)) pageScroll = window.scrollY
    }
    window.addEventListener('scroll', save, { passive: true })
    return () => window.removeEventListener('scroll', save)
  }, [inside])

  const back = (state as BackState | null)?.knowledgeBack === true
  useEffect(() => {
    if (!back) return
    const y = pageScroll
    // The page may still be loading: keep trying for about a second, until it is tall enough.
    let tries = 0
    let frame = 0
    const go = () => {
      window.scrollTo(0, y)
      if (Math.abs(window.scrollY - y) > 1 && ++tries < 60) frame = requestAnimationFrame(go)
    }
    go()
    return () => cancelAnimationFrame(frame)
  }, [back, key])
}
