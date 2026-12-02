// A new page written by hand, before its first save (FR-KN-ED-15, D-98): the page editor with a draft
// instead of a saved page. The draft is the pending page (pending.ts keeps it every few seconds and
// when the window closes), shown in the tree instead of as a tab. *Save* makes it a page marked "not
// checked"; until then it is no page at all (not searched, counted or exported).
import { ChevronRight, FilePenLine } from 'lucide-react'
import { memo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useCategoryList } from '@/api/categories'
import { useCreateGroup, useGroups, usePageTags } from '@/api/knowledge'
import { useSettings, useUpdateSettings } from '@/api/settings'
import { MarkdownEditor } from '@/components/editor/MarkdownEditor'
import { EditPreviewToggle, type EditorMode, MarkdownHints, MarkdownPreview } from '@/components/editor/MarkdownField'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { EmptyState, SectionCard } from '@/components/shared/PageHeader'
import { CategoryDot } from '@/components/shared/tint'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { discardTreeDraft, isTreeDraft } from '@/features/creation/pending'
import { useT } from '@/i18n'
import { useSettled } from '@/lib/useSettled'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store'
import type { PageDraft } from '@/store/creation'
import { GroupNameDialog } from './GroupDialogs'
import { groupOptions, groupPath } from './groupTree'
import { Prop } from './PageSidebar'
import { SETTLE_MS, TitleField, WordCount } from './PageView'
import { TagInput } from './TagInput'

const NONE = '__none'
const NEW_GROUP = '__new'

/** Changes the draft; pending.ts saves it. */
const patch = (p: Partial<PageDraft>) => useAppStore.getState().setDraft((d) => (d ? { ...d, ...p } : d))
const setTitle = (title: string) => patch({ title })
const setBody = (body: string) => patch({ body })

/** The *Draft* label, here and in the tree. */
export function DraftBadge({ className }: { className?: string }) {
  return <span className={cn('shrink-0 rounded-full bg-tint-blue px-2 py-0.5 text-xs font-medium text-tint-blue-fg', className)}>{useT().knowledge.draft.label}</span>
}

export function DraftView() {
  const draft = useAppStore((s) => (isTreeDraft(s) ? s.draft : null))
  const saveDraftAsPage = useAppStore((s) => s.saveDraftAsPage)
  const categories = useCategoryList()
  const groups = useGroups(draft?.categoryId)
  const settings = useSettings()
  const updateSettings = useUpdateSettings()
  const [mode, setMode] = useState<EditorMode>('edit')
  const [saving, setSaving] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  // A new draft starts in its title; one opened again, in its text.
  const [titleFirst] = useState(() => !draft?.title.trim())
  const toolbarTitle = useSettled(draft?.title.trim() ?? '', SETTLE_MS)
  const navigate = useNavigate()
  const { search } = useLocation()
  const t = useT()
  const k = t.knowledge
  const d = k.draft

  // Saved: the page opens next. Discarded, or never started here: say so.
  if (!draft)
    return saving ? null : (
      <EmptyState icon={FilePenLine} title={d.noDraft}>
        {d.noDraftHint}
      </EmptyState>
    )

  const category = categories.find((c) => c.id === draft.categoryId)
  const group = groups.find((g) => g.id === draft.groupId)

  const save = async () => {
    if (!draft.title.trim()) return void toast.error(d.needTitle)
    if (saving) return
    setSaving(true)
    // No checks now (FR-KN-SV-1): the page is "not checked" until *Run checks*.
    const page = await saveDraftAsPage({ checkStatus: 'not_checked' })
    if (!page) return setSaving(false)
    toast.success(d.saved(page.title), { description: d.savedHint })
    navigate(`/knowledge/${page.id}${search}`)
  }
  const discard = () => {
    setDiscarding(false)
    discardTreeDraft()
    navigate(`/knowledge${search}`)
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_300px]">
      <article className="min-w-0 space-y-4 pb-20">
        <div className="rounded-2xl border bg-card p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="mb-1 flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            <CategoryDot color={category?.color ?? 'slate'} className="mr-1 size-2" />
            <span>{category?.name}</span>
            <ChevronRight className="size-3.5" />
            <span>{group ? groupPath(group, groups) : k.ungrouped}</span>
            <DraftBadge className="ml-2" />
          </div>
          <TitleField title={draft.title} onChange={setTitle} autoFocus={titleFirst} />
          <p className="mt-4 border-t pt-3 text-sm text-muted-foreground">{d.hint}</p>
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <div className="mb-4 flex flex-wrap items-center gap-2 border-b pb-3">
            <EditPreviewToggle mode={mode} onChange={setMode} />
            {/* D-62: the checks underline the source, so they belong to Edit only. */}
            {mode === 'edit' && (
              <>
                <Button size="sm" variant={settings.spellcheck ? 'secondary' : 'outline'} aria-pressed={settings.spellcheck} onClick={() => updateSettings({ spellcheck: !settings.spellcheck })}>
                  {k.page.spelling(settings.spellcheck)}
                </Button>
                <Button size="sm" variant={settings.grammar ? 'secondary' : 'outline'} aria-pressed={settings.grammar} onClick={() => updateSettings({ grammar: !settings.grammar })}>
                  {k.page.grammar(settings.grammar)}
                </Button>
              </>
            )}
            <div className="ml-auto">
              <MarkdownHints pageImages />
            </div>
          </div>
          {/* The editor stays mounted while previewing, so undo history and the cursor survive. */}
          <div className={mode === 'preview' ? 'hidden' : undefined}>
            <MarkdownEditor
              value={draft.body}
              onChange={setBody}
              spellcheck={settings.spellcheck}
              glossaryCategoryId={draft.categoryId}
              imageCategoryId={draft.categoryId}
              minHeight="22rem"
              autoFocus={!titleFirst}
              placeholder={k.page.editorPlaceholder}
            />
            <p className="mt-3 text-xs text-muted-foreground">{k.page.imageTip}</p>
          </div>
          {mode === 'preview' && <MarkdownPreview text={draft.body} minHeight="22rem" glossaryCategoryId={draft.categoryId} />}
          <WordCount text={draft.body} threshold={settings.wordWarningThreshold} />
        </div>
      </article>
      <DraftSidebar categoryId={draft.categoryId} groupId={draft.groupId} tags={draft.tags} />

      {/* As when editing a page: the bar floats at the bottom of the window, so it never scrolls away. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex justify-center px-6">
        <div role="toolbar" aria-label={d.label} className="pointer-events-auto flex max-w-full min-w-0 items-center gap-3 rounded-2xl border bg-card/95 py-2 pr-2 pl-4 shadow-lg backdrop-blur">
          <FilePenLine className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate text-sm">
            <span className="text-muted-foreground">{d.label}</span> <span className="font-medium">{toolbarTitle || d.untitled}</span>
          </span>
          <Button variant="outline" onClick={() => (draft.title.trim() || draft.body.trim() ? setDiscarding(true) : discard())}>
            {d.discard}
          </Button>
          <Button onClick={() => void save()} disabled={saving}>
            {saving ? k.page.saving : t.common.save}
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={discarding}
        title={d.discardTitle}
        description={d.discardDescription(draft.title.trim() || d.untitled)}
        confirmLabel={d.discard}
        onClose={() => setDiscarding(false)}
        onConfirm={discard}
      />
    </div>
  )
}

/** Category, group and tags of the draft, as the page's side panel shows them. Memoised like it (see PageSidebar). */
const DraftSidebar = memo(function DraftSidebar({ categoryId, groupId, tags }: { categoryId: string; groupId?: string; tags: string[] }) {
  const categories = useCategoryList()
  const groups = useGroups(categoryId)
  const allTags = usePageTags()
  const { mutateAsync: createGroup } = useCreateGroup()
  const [newGroup, setNewGroup] = useState(false)
  const t = useT()
  const k = t.knowledge
  return (
    <div className="space-y-4">
      <SectionCard title={k.sidebar.properties}>
        <div className="space-y-4">
          <Prop label={t.common.category}>
            <Select value={categoryId} onValueChange={(v) => patch({ categoryId: v, groupId: undefined })}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {categories.filter((c) => c.status === 'active' || c.id === categoryId).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    <CategoryDot color={c.color} className="size-2" /> {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Prop>
          <Prop label={t.common.group}>
            <Select
              value={groupId && groups.some((g) => g.id === groupId) ? groupId : NONE}
              onValueChange={(v) => (v === NEW_GROUP ? setNewGroup(true) : patch({ groupId: v === NONE ? undefined : v }))}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>{k.ungrouped}</SelectItem>
                {groupOptions(groups).map(({ group: g, label }) => (
                  <SelectItem key={g.id} value={g.id}>
                    {label}
                  </SelectItem>
                ))}
                <SelectItem value={NEW_GROUP}>{k.sidebar.newGroupItem}</SelectItem>
              </SelectContent>
            </Select>
          </Prop>
          <Prop label={t.common.tags}>
            <div className="rounded-lg border px-2 py-1.5">
              <TagInput tags={tags} suggestions={allTags} onChange={(next) => patch({ tags: next })} />
            </div>
          </Prop>
        </div>
      </SectionCard>
      <GroupNameDialog
        open={newGroup}
        title={k.newGroup}
        onClose={() => setNewGroup(false)}
        onSubmit={(name) => {
          void createGroup({ categoryId, name }).then((g) => patch({ groupId: g.id }))
          setNewGroup(false)
        }}
      />
    </div>
  )
})
