// New task dialog (FR-TASK-UI-3, UI-TASK-1). Fields follow requirement §4.1; task links are saved with
// the task, all or nothing (D-105). Similar tasks are listed while typing (FR-TASK-DU-1, D-108).
import { Plus, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { MarkdownField } from '@/components/editor/MarkdownField'
import { CategoryDot, TaskTypeIcon } from '@/components/shared/tint'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useT } from '@/i18n'
import { priorityLabel, PRIORITY_ORDER, typeLabel, TYPE_ORDER } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { DatePicker, LabelInput } from './taskUi'
import { chosenProblems, problemText } from './linkRules'
import { SimilarTasks } from './SimilarTasks'
import { TaskLinkPicker } from './TaskLinkPicker'
import { useCategoryList } from '@/api/categories'
import { type NewLinkKind, type Priority, type Task, type TaskType, useCreateTaskWithLinks, useLinkRoles } from '@/api/tasks'

/** A link chosen for the new task, seen from the new task. */
export type ChosenLink = { kind: NewLinkKind; task: Task }

/** Values the form starts with (the assistant's *Edit…* on a proposed task). */
export interface NewTaskInitial {
  categoryId?: string
  title?: string
  description?: string
  type?: TaskType
  priority?: Priority
  labels?: string[]
  dueDate?: string
  /** D-105: e.g. *Add sub-task* on a task page starts with "Sub-task of" that task. */
  links?: ChosenLink[]
}

export function NewTaskDialog({
  open,
  onOpenChange,
  defaultCategoryId,
  initial,
  onCreated,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  defaultCategoryId?: string
  initial?: NewTaskInitial
  /** Called after the task was created, before the app goes to it. */
  onCreated?: () => void
}) {
  const navigate = useNavigate()
  const categories = useCategoryList()
  const { mutate: createTask, isPending } = useCreateTaskWithLinks()
  const active = categories.filter((p) => p.status === 'active')
  const general = categories.find((p) => p.isGeneral)
  // `t` is the new task below.
  const m = useT()

  const [chosenCategory, setCategoryId] = useState('')
  // Until one is chosen, the default; worked out each time, as the categories may still be loading
  // when the dialog opens (Ctrl+K › New task right after starting).
  // An archived category can't take a task (a sub-task of a task there, an old filter): the next default then.
  const usable = (id?: string) => (active.some((c) => c.id === id) ? id : undefined)
  const categoryId = chosenCategory || (usable(initial?.categoryId) ?? usable(defaultCategoryId) ?? usable(general?.id) ?? active[0]?.id ?? '')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState<TaskType>('general')
  const [priority, setPriority] = useState<Priority>('medium')
  const [labels, setLabels] = useState<string[]>([])
  const [dueDate, setDueDate] = useState<string | undefined>()
  const [links, setLinks] = useState<ChosenLink[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const chosen = useMemo(() => new Set(links.map((l) => l.task.id)), [links])
  const chosenIds = useMemo(() => [...chosen], [chosen])
  // FR-TASK-LN-4: a link that breaks a rule stays, marked red, and holds back *Create task*.
  const roles = useLinkRoles()
  const problems = chosenProblems(links, roles)
  const blocked = problems.some(Boolean)
  const reasons = [...new Set(problems.flatMap((p, i) => (p ? [problemText(m.tasks.links.problem, p, m.tasks.links.theNewTask, links[i].task.key)] : [])))]

  // Reset every time the dialog opens.
  useEffect(() => {
    if (!open) return
    setCategoryId('')
    setTitle(initial?.title ?? '')
    setDescription(initial?.description ?? '')
    setType(initial?.type ?? 'general')
    setPriority(initial?.priority ?? 'medium')
    setLabels(initial?.labels ?? [])
    setDueDate(initial?.dueDate)
    setLinks(initial?.links ?? [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const submit = () => {
    if (!title.trim() || !categoryId || isPending || blocked) return
    createTask(
      {
        input: { categoryId, title: title.trim(), type, description, priority, labels, dueDate: dueDate ?? null },
        links: links.map((l) => ({ kind: l.kind, taskId: l.task.id })),
      },
      {
        onSuccess: (t) => {
          toast.success(m.tasks.newTask.created(t.key))
          onCreated?.()
          onOpenChange(false)
          navigate(`/tasks/${t.key}`)
        },
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{m.common.newTask}</DialogTitle>
          <DialogDescription>{m.tasks.newTask.description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{m.common.category}</Label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={m.common.category} />
                </SelectTrigger>
                <SelectContent>
                  {active.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <CategoryDot color={p.color} className="size-2" />
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{m.common.priority}</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as Priority)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITY_ORDER.map((p) => (
                    <SelectItem key={p} value={p}>
                      {priorityLabel(p)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{m.common.type}</Label>
            <div role="radiogroup" aria-label={m.common.type} className="inline-flex gap-1 rounded-lg border p-1">
              {TYPE_ORDER.map((ty) => (
                <button
                  key={ty}
                  type="button"
                  role="radio"
                  aria-checked={type === ty}
                  onClick={() => setType(ty)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-sm transition-colors',
                    type === ty ? 'bg-accent font-medium text-accent-foreground' : 'text-muted-foreground hover:bg-muted',
                  )}
                >
                  <TaskTypeIcon type={ty} />
                  {typeLabel(ty)}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-task-title">{m.common.title}</Label>
            <Input
              id="new-task-title"
              autoFocus
              value={title}
              placeholder={m.tasks.newTask.titlePlaceholder}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && submit()}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{m.common.description}</Label>
            <div className="rounded-lg border px-3 py-2">
              <MarkdownField small value={description} onChange={setDescription} minHeight="6rem" placeholder={m.tasks.markdownHint} />
            </div>
          </div>
          {/* FR-TASK-DU-1: checked a second after typing stops; *Link* adds "Relates to". */}
          {open && (
            <SimilarTasks
              categoryId={categoryId}
              title={title}
              description={description}
              exclude={chosenIds}
              delay={1000}
              onLink={(task) => setLinks((ls) => (ls.some((l) => l.task.id === task.id) ? ls : [...ls, { kind: 'relates', task }]))}
            />
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{m.common.labels}</Label>
              <LabelInput value={labels} onChange={setLabels} />
            </div>
            <div className="space-y-1.5">
              <Label>{m.common.dueDate}</Label>
              <DatePicker value={dueDate} onChange={setDueDate} className="w-full" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{m.tasks.newTask.links}</Label>
            <div className="flex flex-wrap items-center gap-1.5">
              {links.map((l, i) => (
                <span
                  key={l.task.id}
                  title={l.task.title}
                  data-invalid={problems[i] ? '' : undefined}
                  className={cn(
                    'inline-flex max-w-full items-center gap-1 rounded-md border py-0.5 pr-0.5 pl-2 text-sm',
                    problems[i] ? 'border-destructive/50 bg-destructive/10 text-destructive' : 'bg-muted/50',
                  )}
                >
                  <span className="truncate">{m.tasks.links.chip[l.kind](l.task.key)}</span>
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label={m.tasks.links.removeChip(l.task.key)}
                    onClick={() => setLinks((ls) => ls.filter((x) => x.task.id !== l.task.id))}
                  >
                    <X />
                  </Button>
                </span>
              ))}
              <Button variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
                <Plus /> {m.tasks.links.add}
              </Button>
            </div>
            {blocked && (
              <div role="alert" className="space-y-0.5 text-sm text-destructive">
                {reasons.map((r) => (
                  <p key={r}>{r}</p>
                ))}
                <p className="text-xs">{m.tasks.links.fixLinks}</p>
              </div>
            )}
          </div>
        </div>
        <TaskLinkPicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          description={m.tasks.links.newDescription}
          self={{ hasParent: links.some((l) => l.kind === 'subtaskOf'), hasSubtasks: links.some((l) => l.kind === 'parentOf') }}
          selfName={m.tasks.links.theNewTask}
          exclude={chosen}
          onPick={(kind, task) => {
            setLinks((ls) => [...ls, { kind, task }])
            setPickerOpen(false)
          }}
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {m.common.cancel}
          </Button>
          <Button disabled={!title.trim() || isPending || blocked} onClick={submit}>
            {m.tasks.newTask.create}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
