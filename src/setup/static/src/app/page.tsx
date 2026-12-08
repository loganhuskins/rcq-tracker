import Link from "next/link";
import { Counter } from "./counter";

export default function HomePage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-4 sm:p-6">
      <h1 className="text-2xl font-semibold">Home</h1>
      <p>This page is prerendered at build time and served as a static file.</p>
      <Counter />
      <Link href="/about" className="text-primary underline-offset-4 hover:underline">
        About this App
      </Link>
    </main>
  );
}
