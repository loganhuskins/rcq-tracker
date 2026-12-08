export default function Loading() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4 sm:p-6" aria-busy="true">
      <output className="text-muted-foreground text-sm">Loading tasks...</output>
      <div className="bg-muted h-10 animate-pulse rounded-lg" />
      <div className="bg-muted h-20 animate-pulse rounded-lg" />
    </main>
  );
}
