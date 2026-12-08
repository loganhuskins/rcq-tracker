import { CreateTaskForm } from "@/features/tasks/create-task-form";
import { TaskList } from "@/features/tasks/task-list";

// Reads the database on every request, so it must not be prerendered at build time.
export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">Tasks</h1>
      <section aria-labelledby="add-task-heading" className="flex flex-col gap-4">
        <h2 id="add-task-heading" className="text-lg font-medium">
          Add a task
        </h2>
        <CreateTaskForm />
      </section>
      <section aria-labelledby="task-list-heading" className="flex flex-col gap-4">
        <h2 id="task-list-heading" className="text-lg font-medium">
          Your tasks
        </h2>
        <TaskList />
      </section>
    </main>
  );
}
