import { useState } from "react";
import type { Rcq } from "./schedule-schema";

/** Browsing the schedule, or choosing RCQs to export; leaving selection forgets the choice. */
type SelectionState =
  | { readonly status: "browsing" }
  | { readonly status: "selecting"; readonly ids: ReadonlySet<string> };

export type Selection = {
  readonly selecting: boolean;
  /** The selected upcoming RCQs, in date order. */
  readonly selected: readonly Rcq[];
  /** Every upcoming RCQ is selected (and there is at least one). */
  readonly allSelected: boolean;
  readonly isSelected: (rcq: Rcq) => boolean;
  readonly start: () => void;
  readonly exit: () => void;
  readonly toggle: (rcq: Rcq) => void;
  /** Select every upcoming RCQ, or none when all are selected already. */
  readonly toggleAll: () => void;
};

/**
 * Selection over the upcoming RCQs. An RCQ that leaves the upcoming list (its day ends) leaves
 * the selection with it, and with nothing upcoming there is nothing to select.
 */
export function useSelection(upcoming: readonly Rcq[]): Selection {
  const [state, setState] = useState<SelectionState>({ status: "browsing" });
  const selecting = state.status === "selecting" && upcoming.length > 0;
  const ids = state.status === "selecting" ? state.ids : new Set<string>();
  const selected = selecting ? upcoming.filter((rcq) => ids.has(rcq.id)) : [];
  const allSelected = selected.length > 0 && selected.length === upcoming.length;
  const choose = (next: Iterable<string>) => setState({ status: "selecting", ids: new Set(next) });
  return {
    selecting,
    selected,
    allSelected,
    isSelected: (rcq) => selected.some((chosen) => chosen.id === rcq.id),
    start: () => choose([]),
    exit: () => setState({ status: "browsing" }),
    // From the latest state, not this render's, so two toggles in one event cancel out.
    toggle: (rcq) =>
      setState((current) => {
        if (current.status !== "selecting") return current;
        const next = new Set(current.ids);
        if (!next.delete(rcq.id)) next.add(rcq.id);
        return { status: "selecting", ids: next };
      }),
    toggleAll: () => choose(allSelected ? [] : upcoming.map((rcq) => rcq.id)),
  };
}
