"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/** A small client-side interaction: proves the browser runs the App's JavaScript. */
export function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div className="flex items-center gap-3">
      <Button onClick={() => setCount(count + 1)}>Count</Button>
      <output aria-live="polite">Clicked {count} times</output>
    </div>
  );
}
