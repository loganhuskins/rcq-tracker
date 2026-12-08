"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteTaskAction, setTaskStatusAction, updateTaskAction } from "./actions";
import { idleTaskActionState, type TaskActionState } from "./task-action-state";
import { useAnnounce } from "./task-feedback";
import { TaskFields } from "./task-fields";
import { TASK_STATUS_PRESENTATION } from "./task-status";
import type { Task } from "./task-store";

type RowAction = (previous: TaskActionState, formData: FormData) => Promise<TaskActionState>;

/**
 * Run a row action and report its outcome to the shared live region. The row can disappear when
 * the action succeeds, so the outcome is reported from the call rather than from row state.
 */
function useAnnouncedAction(action: RowAction) {
  const announce = useAnnounce();
  const [pending, startTransition] = useTransition();
  const run = (formData: FormData) => {
    startTransition(async () => {
      const state = await action(idleTaskActionState, formData);
      if (state.status === "success") announce({ kind: "success", text: state.message });
      else if (state.status === "error") announce({ kind: "error", text: state.message });
    });
  };
  return [run, pending] as const;
}

export function TaskRow({ task }: { task: Task }) {
  const [editing, setEditing] = useState(false);
  const [statusAction, statusPending] = useAnnouncedAction(setTaskStatusAction);
  const [deleteAction, deletePending] = useAnnouncedAction(deleteTaskAction);

  const presentation = TASK_STATUS_PRESENTATION[task.status];

  if (editing) {
    return (
      <li className="rounded-lg border p-4">
        <EditTaskForm task={task} onDone={() => setEditing(false)} />
      </li>
    );
  }

  return (
    <li className="rounded-lg border p-4" data-status={task.status}>
      <div className="flex items-start justify-between gap-3">
        <h3
          className={`font-medium break-words ${presentation.struckThrough ? "line-through" : ""}`}
        >
          {task.title}
        </h3>
        <span className="bg-muted shrink-0 rounded px-2 py-0.5 text-xs">{presentation.label}</span>
      </div>
      {task.notes ? (
        <p className="text-muted-foreground mt-1 text-sm break-words whitespace-pre-wrap">
          {task.notes}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <form action={statusAction}>
          <input type="hidden" name="id" value={task.id} />
          <input type="hidden" name="status" value={presentation.next} />
          <Button type="submit" variant="outline" size="sm" disabled={statusPending}>
            {presentation.toggleLabel}
            <span className="sr-only"> {task.title}</span>
          </Button>
        </form>
        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
          Edit<span className="sr-only"> {task.title}</span>
        </Button>
        <form action={deleteAction}>
          <input type="hidden" name="id" value={task.id} />
          <Button type="submit" variant="outline" size="sm" disabled={deletePending}>
            Delete<span className="sr-only"> {task.title}</span>
          </Button>
        </form>
      </div>
    </li>
  );
}

function EditTaskForm({ task, onDone }: { task: Task; onDone: () => void }) {
  const [state, formAction, pending] = useActionState(updateTaskAction, idleTaskActionState);
  const announce = useAnnounce();
  const fieldErrors = state.status === "error" ? state.fieldErrors : {};
  const values =
    state.status === "error" && state.values
      ? state.values
      : { title: task.title, notes: task.notes ?? "" };

  useEffect(() => {
    if (state.status === "success") {
      announce({ kind: "success", text: state.message });
      onDone();
    }
  }, [state, announce, onDone]);

  return (
    <form action={formAction} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="id" value={task.id} />
      <TaskFields
        idSuffix={`-${task.id}`}
        titleLabel="Edit title"
        notesLabel="Edit notes"
        values={values}
        fieldErrors={fieldErrors}
      />
      {state.status === "error" && Object.keys(fieldErrors).length === 0 ? (
        <p role="alert" className="text-destructive text-sm">
          {state.message}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving..." : "Save"}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
