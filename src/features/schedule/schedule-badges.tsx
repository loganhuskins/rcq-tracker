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

/** The details always name the Invites: "1 invite" in outline, "2 invites" filled. */
export function InvitesBadge({ invites }: { invites: Rcq["invites"] }) {
  if (invites === 2) return <TwoInvitesBadge invites={invites} />;
  return (
    <Badge variant="outline" className={BADGE}>
      1 invite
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
