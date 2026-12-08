"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type Feedback = { kind: "success" | "error"; text: string } | undefined;

const AnnounceContext = createContext<(feedback: Feedback) => void>(() => undefined);

/**
 * A live region for the outcome of list actions. It lives outside the rows so a message such as
 * "Task deleted" survives the row disappearing.
 */
export function TaskFeedbackRegion({ children }: { children: ReactNode }) {
  const [feedback, setFeedback] = useState<Feedback>(undefined);

  return (
    <AnnounceContext value={setFeedback}>
      <output aria-live="polite" className="text-sm">
        {feedback?.kind === "success" ? feedback.text : ""}
      </output>
      <div role="alert" className="text-destructive text-sm">
        {feedback?.kind === "error" ? feedback.text : ""}
      </div>
      {children}
    </AnnounceContext>
  );
}

export function useAnnounce() {
  return useContext(AnnounceContext);
}
