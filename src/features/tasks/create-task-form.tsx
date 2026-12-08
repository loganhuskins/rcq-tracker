"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { createTaskAction } from "./actions";
import { idleTaskActionState } from "./task-action-state";
import { TaskFields } from "./task-fields";

export function CreateTaskForm() {
  const [state, formAction, pending] = useActionState(createTaskAction, idleTaskActionState);
  const fieldErrors = state.status === "error" ? state.fieldErrors : {};
  const values = state.status === "error" && state.values ? state.values : { title: "", notes: "" };

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      <TaskFields
        idSuffix=""
        titleLabel="Title"
        notesLabel="Notes"
        values={values}
        fieldErrors={fieldErrors}
      />

      {state.status === "error" && Object.keys(fieldErrors).length === 0 ? (
        <p role="alert" className="text-destructive text-sm">
          {state.message}
        </p>
      ) : null}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Adding..." : "Add task"}
        </Button>
        <output className="text-sm">{state.status === "success" ? state.message : ""}</output>
      </div>
    </form>
  );
}
