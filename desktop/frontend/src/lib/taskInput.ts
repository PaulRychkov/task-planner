import type { Task, TaskInput } from '../types'

export function taskToInput(task: Task): TaskInput {
  return {
    title: task.title,
    description: task.description,
    topic_id: task.topic_id,
    recurrence_kind: task.recurrence_kind,
    recurrence_params: task.recurrence_params,
    start_date: task.start_date,
    due: task.due,
    start_time_minutes: task.start_time_minutes,
    estimated_duration_minutes: task.estimated_duration_minutes,
    effort_minutes: task.effort_minutes,
    all_day: task.all_day,
    requires_pomodoro: task.requires_pomodoro,
    activity_kind: task.activity_kind || undefined,
    confirm_start: task.confirm_start,
    measured_by: task.measured_by,
    priority: task.priority,
    is_active: task.is_active,
  }
}
