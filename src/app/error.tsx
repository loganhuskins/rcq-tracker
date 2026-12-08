"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex max-w-2xl flex-col items-start gap-4 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p role="alert" className="text-destructive text-sm">
        The page could not be loaded.
      </p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
