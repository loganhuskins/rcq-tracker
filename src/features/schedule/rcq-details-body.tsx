import { ExternalLink, MapPin } from "lucide-react";
import type { ReactNode } from "react";
import { CalendarButton } from "./calendar-button";
import { formatDate, formatFee, mapsEmbedLink, mapsSearchLink } from "./format";
import { rcqEntry } from "./ics";
import { RcqDate, RcqTime } from "./rcq-parts";
import { DateNotFinalBadge, FormatBadge, InvitesBadge } from "./schedule-badges";
import type { Rcq } from "./schedule-schema";
import { ICON_ACTION } from "./surfaces";

/**
 * A labelled box of one fact, with an optional 44px action at the right of its label row. A
 * fieldset names the group by its legend; floating the legend lays it out like any other box
 * instead of in the border.
 */
function FactBox({
  label,
  action,
  children,
}: {
  label: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <fieldset className="border-border bg-muted min-w-0 rounded-lg border-2 py-3 pr-3 pl-4">
      <legend className="text-muted-foreground float-left flex min-h-11 items-center font-mono text-[11px] font-bold uppercase">
        {label}
      </legend>
      {action === undefined ? null : <div className="float-right">{action}</div>}
      <div className="clear-both pt-1">{children}</div>
    </fieldset>
  );
}

/** The details of one RCQ under its header: badges (with its Invites), date and fee, address and map, and its event link. */
export function RcqDetailsBody({ rcq }: { rcq: Rcq }) {
  const when = `${rcq.venue}, ${formatDate(rcq.date)}`;
  return (
    <div className="flex flex-col gap-3 overflow-y-auto p-4">
      <div className="flex flex-wrap items-center gap-2">
        <FormatBadge format={rcq.format} />
        <InvitesBadge invites={rcq.invites} />
        {rcq.tentative === true ? <DateNotFinalBadge /> : null}
      </div>
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <FactBox label="Date & time" action={<CalendarButton label={when} entry={rcqEntry(rcq)} />}>
          <div className="flex flex-col font-mono text-xs leading-relaxed font-bold">
            <RcqDate rcq={rcq} />
            <RcqTime rcq={rcq} />
          </div>
        </FactBox>
        <FactBox label="Entry fee">
          {rcq.fee === undefined ? null : (
            <div className="font-mono text-lg font-bold">{formatFee(rcq.fee)}</div>
          )}
        </FactBox>
      </div>
      <FactBox
        label="Address"
        action={
          <a
            className={ICON_ACTION}
            href={mapsSearchLink(rcq.venue, rcq.address)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${rcq.venue} in Google Maps (opens in a new tab)`}
          >
            <MapPin aria-hidden />
          </a>
        }
      >
        <div className="text-sm font-bold wrap-anywhere">{rcq.address}</div>
        {/* Mounted only with the details. Its box has a fixed shape, so nothing moves when it loads. */}
        <iframe
          title={`Map of ${rcq.venue}`}
          src={mapsEmbedLink(rcq.venue, rcq.address)}
          loading="lazy"
          // Kept out of the tab order: inside a cross-origin frame Escape cannot close the
          // details. The Maps link above opens the same place.
          tabIndex={-1}
          referrerPolicy="no-referrer"
          sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
          className="border-border bg-card mt-3 aspect-video w-full rounded-md border-2"
        />
      </FactBox>
      {rcq.link === undefined ? null : (
        <a
          className="press bg-card hover:bg-muted inline-flex min-h-11 items-center gap-2 self-start rounded-lg px-4 text-sm font-bold"
          href={rcq.link}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Event page for ${rcq.venue} (opens in a new tab)`}
        >
          Event page
          <ExternalLink aria-hidden className="size-4" />
        </a>
      )}
    </div>
  );
}
