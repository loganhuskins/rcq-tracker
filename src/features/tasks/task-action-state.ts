import type { FieldErrors, TaskFormValues } from "./task-input.ts";

/** What a Task form or control shows after a submit. */
export type TaskActionState =
  | { status: "idle" }
  | { status: "success"; message: string }
  | {
      status: "error";
      /** Always set: what went wrong, for people and assistive technology. */
      message: string;
      fieldErrors: FieldErrors;
      /** The values the person submitted, so a failed form keeps their text. */
      values: TaskFormValues | undefined;
    };

export const idleTaskActionState: TaskActionState = { status: "idle" };
