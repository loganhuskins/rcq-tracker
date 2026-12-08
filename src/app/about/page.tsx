import Link from "next/link";

export default function AboutPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">About</h1>
      <p>A second prerendered page, reached by a client-side link.</p>
      <Link href="/" className="text-primary underline-offset-4 hover:underline">
        Back home
      </Link>
    </main>
  );
}
