import type { MeetingTask } from '../types'

function responsibleLabel(responsible: string): string {
  return responsible.includes(',') ? 'Ответственные:' : 'Ответственный:'
}

function TaskMeta({ label, value }: { label: string; value: string }) {
  return (
    <span className="block text-xs text-slate-500">
      <span className="font-medium text-slate-600">{label}</span> {value}
    </span>
  )
}

function TaskItem({ task }: { task: MeetingTask }) {
  return (
    <li className="rounded-xl bg-slate-50 px-4 py-3">
      <span className="mb-1.5 block text-sm text-slate-800">{task.title}</span>
      {task.responsible && (
        <TaskMeta label={responsibleLabel(task.responsible)} value={task.responsible} />
      )}
      {task.customer && <TaskMeta label="Заказчик:" value={task.customer} />}
      {task.deadline && <TaskMeta label="Дедлайн:" value={task.deadline} />}
    </li>
  )
}

export function TaskList({ tasks }: { tasks: MeetingTask[] }) {
  return (
    <>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
        Задачи
      </h3>
      {tasks.length === 0 ? (
        <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
          На встрече задачи не обсуждали.
        </p>
      ) : (
        <ul className="space-y-3">
          {tasks.map((task, index) => (
            <TaskItem key={index} task={task} />
          ))}
        </ul>
      )}
    </>
  )
}
