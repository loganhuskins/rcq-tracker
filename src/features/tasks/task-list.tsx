import { TaskFeedbackRegion } from "./task-feedback";
import { TaskRow } from "./task-row";
import { getTaskStore } from "./task-store";

export function TaskList() {
  const result = getTaskStore().list();

  if (!result.ok) {
    return (
      <p role="alert" className="text-destructive text-sm">
        Tasks could not be loaded. Reload the page to try again.
      </p>
    );
  }

  return (
    <TaskFeedbackRegion>
      {result.tasks.length === 0 ? (
        <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">
          No tasks yet. Add your first task above.
        </p>
      ) : (
        <ul aria-label="Tasks" className="flex flex-col gap-3">
          {result.tasks.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </ul>
      )}
    </TaskFeedbackRegion>
  );
}
