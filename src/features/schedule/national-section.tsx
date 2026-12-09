import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Disclosure } from "./disclosure";
import { formatRoundName } from "./format";
import type { RcGroup, RcGrouping } from "./lifecycle";
import { NationalEventCard, type NationalKind } from "./national-event-card";
import type { NationalEvent } from "./schedule-schema";
import { BAND, SURFACE } from "./surfaces";

/** Each section's band colour: green for the RCs, a tint of the theme's red for the Spotlights. */
const BAND_COLOURS = {
  rc: "bg-rc-band text-rc-band-foreground",
  spotlight: "bg-spotlight-band text-spotlight-band-foreground",
} as const satisfies Record<NationalKind, string>;

/**
 * A group's heading: its Round's name, the Displayed round's marked as the one the listed RCQs
 * lead to, or "Other RCs" for those no Round feeds.
 */
function GroupHeading({ group }: { group: RcGroup }) {
  const className = "flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs font-bold";
  switch (group.kind) {
    case "round":
      return (
        <h3 className={className}>
          {formatRoundName(group.round.label)}
          {group.displayed ? (
            <>
              {" "}
              <span className="sr-only">· </span>
              <span className="bg-rc-band text-rc-band-foreground rounded-full px-2 py-0.5">
                these RCQs
              </span>
            </>
          ) : null}
        </h3>
      );
    case "unfed":
      return <h3 className={className}>Other RCs</h3>;
    default: {
      const unreachable: never = group;
      return unreachable;
    }
  }
}

/** The visible events: one list, or, when grouped, each group under its heading. */
function VisibleEvents({
  kind,
  visible,
  grouping,
}: {
  kind: NationalKind;
  visible: readonly NationalEvent[];
  grouping: RcGrouping;
}) {
  switch (grouping.status) {
    case "flat":
      return visible.map((event) => (
        <NationalEventCard key={event.id} event={event} kind={kind} level={3} />
      ));
    case "grouped":
      return grouping.groups.map((group) => (
        <div
          key={group.kind === "round" ? group.round.id : "unfed"}
          data-testid="rc-group"
          className="flex flex-col gap-3"
        >
          <GroupHeading group={group} />
          {group.rcs.map((event) => (
            <NationalEventCard key={event.id} event={event} kind={kind} level={4} />
          ))}
        </div>
      ));
    default: {
      const unreachable: never = grouping;
      return unreachable;
    }
  }
}

/**
 * A national section: its visible events, grouped when the caller groups them, then the rest
 * under a collapsed disclosure with a count. The disclosure is absent when nothing is under it,
 * and the section when it has no event.
 */
export function NationalSection({
  id,
  kind,
  title,
  visible,
  grouping,
  hidden,
  hiddenLabel,
  hiddenCount,
}: {
  id: string;
  kind: NationalKind;
  title: string;
  visible: readonly NationalEvent[];
  /** How the visible events are shown: as one list, or in the groups given. */
  grouping: RcGrouping;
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
        <div className={cn("flex flex-col p-5", grouping.status === "grouped" ? "gap-5" : "gap-3")}>
          <VisibleEvents kind={kind} visible={visible} grouping={grouping} />
          {hidden.length === 0 ? null : (
            <Disclosure label={hiddenLabel} count={hiddenCount}>
              <div className="flex flex-col gap-3 pt-2">
                {hidden.map((event) => (
                  <NationalEventCard key={event.id} event={event} kind={kind} level={3} />
                ))}
              </div>
            </Disclosure>
          )}
        </div>
      </section>
    </Card>
  );
}
