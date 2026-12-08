import type { SliceCreator } from './types'

export interface UiSlice {
  commandOpen: boolean
  setCommandOpen: (open: boolean) => void
  /** The last Knowledge screen (path and query), for the Knowledge tab (UI-NAV-1, D-106). */
  knowledgeAt: string | null
  setKnowledgeAt: (at: string) => void
}

export const createUiSlice: SliceCreator<UiSlice> = (set) => ({
  commandOpen: false,
  setCommandOpen: (open) => set({ commandOpen: open }),
  knowledgeAt: null,
  setKnowledgeAt: (at) => set({ knowledgeAt: at }),
})
