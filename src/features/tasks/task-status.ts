import type { TaskStatus } from "./task-input.ts";

type StatusPresentation = {
  /** The badge text. */
  label: string;
  /** The button that moves a Task out of this status. */
  toggleLabel: string;
  /** The status that button sets. */
  next: TaskStatus;
  /** Confirmation shown after a Task is set to this status. */
  changedMessage: string;
  struckThrough: boolean;
};

/** Everything the UI says about a status, in one place. A new status fails to compile until added. */
export const TASK_STATUS_PRESENTATION: Record<TaskStatus, StatusPresentation> = {
  open: {
    label: "Open",
    toggleLabel: "Mark done",
    next: "done",
    changedMessage: "Task reopened",
    struckThrough: false,
  },
  done: {
    label: "Done",
    toggleLabel: "Reopen",
    next: "open",
    changedMessage: "Task marked done",
    struckThrough: true,
  },
};
