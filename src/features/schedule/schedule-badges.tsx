import { CalendarClock, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Rcq } from "./schedule-schema";

const BADGE = "border-border font-mono font-bold";

/** Each format's colours, from the tokens in globals.css; the same wherever the format shows. */
const FORMAT_COLOURS = {
  Standard: "bg-format-standard text-format-standard-foreground",
  Pioneer: "bg-format-pioneer text-format-pioneer-foreground",
  Modern: "bg-format-modern text-format-modern-foreground",
  Limited: "bg-format-limited text-format-limited-foreground",
  "Team Limited": "bg-format-team-limited text-format-team-limited-foreground",
} as const satisfies Record<Rcq["format"], string>;

export function FormatBadge({ format }: { format: Rcq["format"] }) {
  return (
    <Badge variant="outline" data-format={format} className={cn(BADGE, FORMAT_COLOURS[format])}>
      {format}
    </Badge>
  );
}

/** Marks an RCQ whose date is not final; the caller shows it only for one. Dashed, as not yet set. */
export function DateNotFinalBadge() {
  return (
    <Badge
      variant="outline"
      data-tentative
      className={cn(BADGE, "bg-tentative text-tentative-foreground border-dashed")}
    >
      <CalendarClock aria-hidden />
      Date not final
    </Badge>
  );
}

/** Marks an RCQ at a Premium store; the caller shows it only for one. */
export function PremiumBadge() {
  return (
    <Badge
      variant="outline"
      data-premium
      className={cn(BADGE, "bg-premium text-premium-foreground")}
    >
      <Star aria-hidden className="fill-current" />
      Premium store
    </Badge>
  );
}
