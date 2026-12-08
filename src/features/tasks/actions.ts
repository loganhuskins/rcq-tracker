"use server";

import { revalidatePath } from "next/cache";
import { getTaskStore } from "./task-store.ts";
import type { CreateTaskResult, DeleteTaskResult, UpdateTaskResult } from "./task-store.ts";
import {
  parseTaskId,
  parseTaskInput,
  parseTaskStatus,
  type FieldErrors,
  type TaskFormValues,
} from "./task-input.ts";
import type { TaskActionState } from "./task-action-state.ts";
import { TASK_STATUS_PRESENTATION } from "./task-status.ts";

const NOT_FOUND_MESSAGE = "That task no longer exists. The list has been refreshed.";
const UNAVAILABLE_MESSAGE = "The change could not be saved. Try again.";

function failure(message: string, values?: TaskFormValues): TaskActionState {
  return { status: "error", message, fieldErrors: {}, values };
}

function invalidFields(fieldErrors: FieldErrors, values: TaskFormValues): TaskActionState {
  return {
    status: "error",
    message: "Fix the highlighted fields and try again.",
    fieldErrors,
    values,
  };
}

/** Turn a store result into the state to show, revalidating whenever the list may have changed. */
function settle(
  result: CreateTaskResult | UpdateTaskResult | DeleteTaskResult,
  successMessage: string,
  values?: TaskFormValues,
): TaskActionState {
  if (result.ok) {
    revalidatePath("/");
    return { status: "success", message: successMessage };
  }
  switch (result.reason) {
    case "not-found":
      revalidatePath("/");
      return failure(NOT_FOUND_MESSAGE, values);
    case "constraint":
    case "unavailable":
      return failure(UNAVAILABLE_MESSAGE, values);
    default: {
      const unreachable: never = result;
      throw new Error(`Unknown result: ${JSON.stringify(unreachable)}`);
    }
  }
}

function textField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function readTaskForm(formData: FormData): TaskFormValues {
  return { title: textField(formData, "title"), notes: textField(formData, "notes") };
}

export async function createTaskAction(
  _previous: TaskActionState,
  formData: FormData,
): Promise<TaskActionState> {
  const values = readTaskForm(formData);
  const parsed = parseTaskInput(values);
  if (!parsed.ok) return invalidFields(parsed.fieldErrors, values);
  return settle(getTaskStore().create(parsed.input), "Task added", values);
}

export async function updateTaskAction(
  _previous: TaskActionState,
  formData: FormData,
): Promise<TaskActionState> {
  const values = readTaskForm(formData);
  const id = parseTaskId(formData.get("id"));
  if (!id.ok) return failure("That task could not be found.", values);
  const parsed = parseTaskInput(values);
  if (!parsed.ok) return invalidFields(parsed.fieldErrors, values);
  return settle(getTaskStore().update(id.id, parsed.input), "Task saved", values);
}

export async function setTaskStatusAction(
  _previous: TaskActionState,
  formData: FormData,
): Promise<TaskActionState> {
  const id = parseTaskId(formData.get("id"));
  const status = parseTaskStatus(formData.get("status"));
  if (!id.ok || !status.ok) return failure("That change was not understood.");
  const message = TASK_STATUS_PRESENTATION[status.status].changedMessage;
  return settle(getTaskStore().setStatus(id.id, status.status), message);
}

export async function deleteTaskAction(
  _previous: TaskActionState,
  formData: FormData,
): Promise<TaskActionState> {
  const id = parseTaskId(formData.get("id"));
  if (!id.ok) return failure("That task could not be found.");
  return settle(getTaskStore().delete(id.id), "Task deleted");
}
