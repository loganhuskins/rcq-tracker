import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Disclosure } from "./disclosure";
import { NationalEventCard, type NationalKind } from "./national-event-card";
import type { NationalEvent } from "./schedule-schema";
import { SURFACE } from "./surfaces";

/**
 * A national section: its visible events, then the rest under a collapsed disclosure with a
 * count. The disclosure is absent when nothing is under it, and the section when it has no event.
 */
export function NationalSection({
  id,
  kind,
  title,
  visible,
  hidden,
  hiddenLabel,
  hiddenCount,
}: {
  id: string;
  kind: NationalKind;
  title: string;
  visible: readonly NationalEvent[];
  hidden: readonly NationalEvent[];
  hiddenLabel: string;
  /** The count after the disclosure's label, like "4 RCs". */
  hiddenCount: string;
}) {
  if (visible.length === 0 && hidden.length === 0) return null;
  return (
    <Card className={cn(SURFACE, "p-5")}>
      <section aria-labelledby={id} className="flex flex-col gap-3">
        <h2 id={id} className="border-border border-b-2 pb-3 text-base font-extrabold sm:text-lg">
          {title}
        </h2>
        {visible.map((event) => (
          <NationalEventCard key={event.id} event={event} kind={kind} />
        ))}
        {hidden.length === 0 ? null : (
          <Disclosure label={hiddenLabel} count={hiddenCount}>
            <div className="flex flex-col gap-3 pt-2">
              {hidden.map((event) => (
                <NationalEventCard key={event.id} event={event} kind={kind} />
              ))}
            </div>
          </Disclosure>
        )}
      </section>
    </Card>
  );
}
