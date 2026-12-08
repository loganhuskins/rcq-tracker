import { useSyncExternalStore } from "react";

const MINUTE = 60_000;

/** The current time rounded down to the minute: a stable snapshot between ticks. */
function currentMinute(): number {
  return Math.floor(Date.now() / MINUTE) * MINUTE;
}

function subscribe(onChange: () => void): () => void {
  const timer = setInterval(onChange, MINUTE / 2);
  return () => clearInterval(timer);
}

/**
 * The instant the lifecycle runs against, in milliseconds. The prerender and hydration use
 * `builtAt`, the build instant, so the HTML hydrates as built; right after, the browser's own
 * minute takes over and React re-renders only what it changes.
 */
export function useNow(builtAt: number): number {
  return useSyncExternalStore(subscribe, currentMinute, () => builtAt);
}
