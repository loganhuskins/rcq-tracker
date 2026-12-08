import { useSyncExternalStore } from "react";

/** Tailwind's `md`: the table and the details Dialog from here up, cards and the Drawer below. */
const WIDE = "(min-width: 768px)";

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Whether the viewport is at least 768px wide; the prerender assumes it is. */
export function useWideViewport(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}
