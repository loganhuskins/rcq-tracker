import { Badge } from "@/components/ui/badge";
import type { Rcq } from "./schedule-schema";

const BADGE = "border-border font-mono font-bold";

export function FormatBadge({ format }: { format: Rcq["format"] }) {
  return (
    <Badge variant="outline" className={BADGE}>
      {format}
    </Badge>
  );
}

/** Shown only for an RCQ with two Invites; the list never marks one Invite. */
export function TwoInvitesBadge({ invites }: { invites: Rcq["invites"] }) {
  if (invites !== 2) return null;
  return (
    <Badge variant="secondary" className={BADGE}>
      2 invites
    </Badge>
  );
}
