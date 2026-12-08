import { describe, expect, it } from "vitest";
import { TASK_STATUS_PRESENTATION } from "./task-status";

describe("TASK_STATUS_PRESENTATION", () => {
  it("describes an open Task and what its toggle does", () => {
    expect(TASK_STATUS_PRESENTATION.open).toEqual({
      label: "Open",
      toggleLabel: "Mark done",
      next: "done",
      changedMessage: "Task reopened",
      struckThrough: false,
    });
  });

  it("describes a done Task and what its toggle does", () => {
    expect(TASK_STATUS_PRESENTATION.done).toEqual({
      label: "Done",
      toggleLabel: "Reopen",
      next: "open",
      changedMessage: "Task marked done",
      struckThrough: true,
    });
  });
});
