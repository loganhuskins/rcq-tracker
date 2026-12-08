import { Star } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

// The theme's surface: a black border and its hard offset shadow, in place of the Card's ring.
const SURFACE = "gap-0 border-2 border-border p-5 shadow ring-0";

function NationalSection({ id, title }: { id: string; title: string }): ReactNode {
  return (
    <Card className={SURFACE}>
      <section aria-labelledby={id}>
        <h2 id={id} className="border-border border-b-2 pb-3 text-base font-extrabold sm:text-lg">
          {title}
        </h2>
      </section>
    </Card>
  );
}

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-border bg-card border-b-2">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 md:px-8">
          <span className="border-border bg-primary text-primary-foreground grid size-9 place-items-center rounded-lg border-2">
            <Star aria-hidden className="size-4 fill-current" />
          </span>
          <h1 className="text-lg font-extrabold tracking-tight md:text-xl">Oklahoma RCQ Circuit</h1>
        </div>
      </header>

      <main className="flex-1">
        <div className="border-border bg-card border-b-2">
          <div className="mx-auto flex min-h-11 max-w-7xl items-center px-4 py-2 md:px-8">
            <h2 className="text-base font-extrabold">Upcoming RCQs</h2>
          </div>
        </div>
        <div className="wide:grid-cols-12 wide:p-8 mx-auto grid max-w-7xl grid-cols-1 items-start gap-8 p-4 md:p-6">
          <div data-testid="rcq-column" className="wide:col-span-7 flex flex-col gap-6" />
          <div data-testid="national-column" className="wide:col-span-5 flex flex-col gap-8">
            <NationalSection id="rc-heading" title="US Regional Championships" />
            <NationalSection id="spotlight-heading" title="Magic Spotlight Series" />
          </div>
        </div>
      </main>

      <footer className="border-border bg-card text-muted-foreground border-t-2 px-4 py-5 text-xs md:px-8">
        <p className="mx-auto max-w-7xl">
          Unofficial community schedule. Not affiliated with Wizards of the Coast or Star City
          Games.
        </p>
      </footer>
    </div>
  );
}
