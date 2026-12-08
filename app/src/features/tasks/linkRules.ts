// The parent / sub-task rules (FR-TASK-LN-4, D-105), checked when a task is picked for a link. Rust
// checks them again when saving.
import type { LinkRoles, NewLinkKind, Task } from '@/api/tasks'

/** The task a link is added to, as far as the rules go. A new task has no id yet. */
export type LinkSelf = { id?: string; hasParent: boolean; hasSubtasks: boolean }

/** Why a link can't be made, and which end of it the reason is about. */
export type LinkProblem = { rule: 'hasParent' | 'hasSubtasks' | 'isSubtask'; who: 'self' | 'other' }

export const KINDS: NewLinkKind[] = ['relates', 'parentOf', 'subtaskOf']

/** For a task that exists: whether it has a parent or sub-tasks now. */
export function selfFromRoles(task: Task, roles: LinkRoles): LinkSelf {
  return { id: task.id, hasParent: roles.withParent.includes(task.id), hasSubtasks: roles.withSubtasks.includes(task.id) }
}

/** FR-TASK-LN-4: one parent per task, one level deep. `null` when the link is fine. */
export function linkProblem(kind: NewLinkKind, otherId: string, self: LinkSelf, roles: LinkRoles): LinkProblem | null {
  const otherHasParent = roles.withParent.includes(otherId)
  if (kind === 'parentOf') {
    if (self.hasParent) return { rule: 'isSubtask', who: 'self' }
    if (otherHasParent) return { rule: 'hasParent', who: 'other' }
    if (roles.withSubtasks.includes(otherId)) return { rule: 'hasSubtasks', who: 'other' }
  } else if (kind === 'subtaskOf') {
    if (self.hasParent) return { rule: 'hasParent', who: 'self' }
    if (self.hasSubtasks) return { rule: 'hasSubtasks', who: 'self' }
    if (otherHasParent) return { rule: 'isSubtask', who: 'other' }
  }
  return null
}

/** The new task's chosen links, each checked against the existing tasks and the other chosen links. */
export function chosenProblems(links: { kind: NewLinkKind; task: Task }[], roles: LinkRoles): (LinkProblem | null)[] {
  return links.map((l, i) => {
    const others = links.filter((_, j) => j !== i)
    const self = { hasParent: others.some((o) => o.kind === 'subtaskOf'), hasSubtasks: others.some((o) => o.kind === 'parentOf') }
    return linkProblem(l.kind, l.task.id, self, roles)
  })
}

/** The reason in words; `selfName` is the task's key, or "The new task". */
export function problemText(
  texts: Record<LinkProblem['rule'], (key: string) => string>,
  p: LinkProblem,
  selfName: string,
  otherKey: string,
): string {
  return texts[p.rule](p.who === 'self' ? selfName : otherKey)
}
