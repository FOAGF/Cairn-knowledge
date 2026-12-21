// The duplicate check of a new task (FR-TASK-DU-1, D-108): existing tasks similar to the one about
// to be created, in the New task dialog and on the assistant's proposed task. Found by meaning,
// without a model call; it never holds the task back.
import { TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { MeaningNotice } from '@/components/shared/MeaningNotice'
import { CategoryDot, StatusBadge } from '@/components/shared/tint'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n'
import { cn } from '@/lib/utils'
import { useCategoryList } from '@/api/categories'
import { rankedByMeaning } from '@/api/search'
import { type Task, useTaskDuplicates } from '@/api/tasks'

/**
 * `value`, once it has stayed the same for `ms` (so typing asks nothing until it pauses). With a
 * wait it starts empty: the New task dialog still holds its last text in its first render.
 */
function useSettled(value: string, ms: number): string {
  const [settled, setSettled] = useState(ms > 0 ? '' : value)
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return settled
}

export function SimilarTasks({
  categoryId,
  title,
  description,
  exclude,
  delay = 0,
  onLink,
  className,
}: {
  categoryId: string
  title: string
  description: string
  /** Tasks not to list: those already chosen as links. */
  exclude: string[]
  /** Milliseconds the text must stay unchanged before it is checked (a form being typed in). */
  delay?: number
  /** With it, each task has *Link* (the New task dialog); without, its title opens the task. */
  onLink?: (task: Task) => void
  className?: string
}) {
  const t = useT().tasks.similar
  const categories = useCategoryList()
  const settledTitle = useSettled(title.trim(), delay)
  const settledDescription = useSettled(description, delay)
  const { data } = useTaskDuplicates({ categoryId, title: settledTitle, description: settledDescription, excludeTaskIds: exclude })
  // The check gives back the tasks it was asked to leave out last time until the new answer is there.
  const hits = (data?.hits ?? []).filter((h) => !exclude.includes(h.task.id))
  if (!settledTitle || !data || hits.length === 0) return null
  // Keyword matches (no index yet, or no search model) have no similarity to show.
  const showScore = rankedByMeaning(data.meaning)

  return (
    <div className={cn('space-y-1.5', className)} data-similar-tasks="">
      <p className="text-sm font-medium">{t.title}</p>
      {hits.some((h) => h.likely) && (
        <p role="status" className="flex items-center gap-1.5 text-sm text-tint-amber-fg">
          <TriangleAlert className="size-4 shrink-0" /> {t.warning}
        </p>
      )}
      <MeaningNotice meaning={data.meaning} />
      <ul className="divide-y rounded-lg border">
        {hits.map(({ task, score, likely }) => (
          <li key={task.id} data-likely={likely ? '' : undefined} className="flex items-center gap-2 px-2.5 py-1.5">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex items-center gap-2 text-sm">
                <CategoryDot color={categories.find((c) => c.id === task.categoryId)?.color ?? 'slate'} className="size-2" />
                <span className="font-mono text-xs text-muted-foreground">{task.key}</span>
                {onLink ? (
                  <span className="min-w-0 truncate" title={task.title}>
                    {task.title}
                  </span>
                ) : (
                  <Link to={`/tasks/${task.key}`} className="min-w-0 truncate hover:underline" title={task.title}>
                    {task.title}
                  </Link>
                )}
              </p>
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <StatusBadge status={task.status} className="px-2 py-0" />
                {likely && <Badge className="bg-tint-amber text-tint-amber-fg">{t.likely}</Badge>}
                {showScore && <span className="tabular-nums">{t.score(Math.round((score ?? 0) * 100))}</span>}
              </p>
            </div>
            {onLink && (
              <Button variant="outline" size="xs" aria-label={t.linkLabel(task.key)} onClick={() => onLink(task)}>
                {t.link}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
