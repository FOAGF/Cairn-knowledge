// The task link picker (FR-TASK-LN-1, -2, -4; D-105): a link type, then a search. The task page
// and the New task dialog both use it. Every task is offered; a picked task that breaks a rule shows
// the reason in red. On the task page that pick can't be added; in New task it is added and marked
// red there, until it is removed. Rust checks the rules again when saving. The tasks opened last
// come first, as in the `#` suggestions, and adding one counts as opening it (D-94, D-112).
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { CategoryDot } from '@/components/shared/tint'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'
import { useCategoryList } from '@/api/categories'
import { OPENED_FIRST, openedFirst, recentlyOpened, recordOpened } from '@/api/opened'
import { ALL_TASKS, type NewLinkKind, type Task, useLinkRoles, useTasks } from '@/api/tasks'
import { KINDS, linkProblem, type LinkSelf, problemText } from './linkRules'

export function TaskLinkPicker({
  open,
  onOpenChange,
  description,
  self,
  selfName,
  blockInvalid,
  exclude,
  pending,
  onPick,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  description: string
  self: LinkSelf
  /** The task's key, or "The new task", for the reason a pick breaks a rule. */
  selfName: string
  /** The task page: a pick that breaks a rule can't be added. */
  blockInvalid?: boolean
  /** Tasks already linked (or already chosen): not offered again. */
  exclude: Set<string>
  pending?: boolean
  onPick: (kind: NewLinkKind, task: Task) => void
}) {
  const categories = useCategoryList()
  const roles = useLinkRoles()
  const [kind, setKind] = useState<NewLinkKind>('relates')
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<Task | null>(null)
  const m = useT()

  // Each time it opens: "relates to", an empty search.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setKind('relates')
      setQ('')
      setPicked(null)
    }
  }

  // Rust searches key, title and description; closed tasks can be linked too. Every match is
  // fetched, so a task opened lately can move up from far down the due-date order.
  const text = q.trim()
  const filter = useMemo(() => (text ? { text, includeClosed: true } : ALL_TASKS), [text])
  const found = useTasks(filter).data
  // Read again each time the picker opens.
  const recent = useQuery({ queryKey: ['opened', 'task'], queryFn: () => recentlyOpened('task'), enabled: open, staleTime: 0 }).data

  // D-112: the order of the `#` suggestions (D-94). The tasks opened before come first, most recent
  // first: every match when something is typed, at most 10 when not; then the rest by due date.
  const results = useMemo(() => {
    const offered = (found ?? []).filter((t) => t.id !== self.id && !exclude.has(t.id))
    return openedFirst(offered, (t) => t.id, recent ?? [], text ? Infinity : OPENED_FIRST).slice(0, 40)
  }, [found, recent, text, self.id, exclude])
  // FR-TASK-LN-4, checked when a task is picked.
  const problem = picked ? linkProblem(kind, picked.id, self, roles) : null

  const add = () => {
    if (!picked) return
    recordOpened('task', picked.id) // D-94: a pick counts as opening it
    onPick(kind, picked)
  }

  const label = { relates: m.tasks.links.relatesTo, parentOf: m.tasks.links.parentOf, subtaskOf: m.tasks.links.subtaskOf }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{m.tasks.links.add}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Select
          value={kind}
          onValueChange={(v) => {
            setKind(v as NewLinkKind)
            setPicked(null)
          }}
        >
          <SelectTrigger className="w-full" aria-label={m.common.type}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {KINDS.map((k) => (
              <SelectItem key={k} value={k}>
                {label[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input autoFocus placeholder={m.tasks.links.search} value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="max-h-64 space-y-0.5 overflow-y-auto">
          {results.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => setPicked(t)}
                className={cn('flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted', picked?.id === t.id && 'bg-accent text-accent-foreground')}
              >
                <span className="font-mono text-xs text-muted-foreground">{t.key}</span>
                <span className="min-w-0 flex-1 truncate">{t.title}</span>
                <CategoryDot color={categories.find((p) => p.id === t.categoryId)?.color ?? 'slate'} className="size-2" />
              </button>
            </li>
          ))}
          {results.length === 0 && <li className="p-3 text-center text-sm text-muted-foreground">{m.tasks.links.noTasks}</li>}
        </ul>
        {problem && picked && (
          <p role="alert" className="text-sm text-destructive">
            {problemText(m.tasks.links.problem, problem, selfName, picked.key)}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {m.common.cancel}
          </Button>
          <Button disabled={!picked || pending || (blockInvalid && !!problem)} onClick={add}>
            {m.tasks.links.add}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
