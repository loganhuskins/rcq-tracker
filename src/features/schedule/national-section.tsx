import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Disclosure } from "./disclosure";
import { NationalEventCard, type NationalKind } from "./national-event-card";
import type { NationalEvent } from "./schedule-schema";
import { BAND, SURFACE } from "./surfaces";

/** Each section's band colour: green for the RCs, a tint of the theme's red for the Spotlights. */
const BAND_COLOURS = {
  rc: "bg-rc-band text-rc-band-foreground",
  spotlight: "bg-spotlight-band text-spotlight-band-foreground",
} as const satisfies Record<NationalKind, string>;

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
    <Card className={SURFACE}>
      <section aria-labelledby={id}>
        <div data-testid="national-band" className={cn(BAND, BAND_COLOURS[kind])}>
          <h2 id={id} className="flex min-h-11 items-center text-lg font-extrabold sm:text-xl">
            {title}
          </h2>
        </div>
        <div className="flex flex-col gap-3 p-5">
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
        </div>
      </section>
    </Card>
  );
}
