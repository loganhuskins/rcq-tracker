import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { isShown } from "./disclosure";
import {
  activateRow,
  isRowSelected,
  LaterTrigger,
  type LaterRcqs,
  RcqDate,
  RcqLeading,
  RcqPlace,
  RcqTime,
  RcqTrailing,
  RcqVenue,
  type RowBehaviour,
} from "./rcq-parts";
import { DateNotFinalBadge, FormatBadge, TwoInvitesBadge } from "./schedule-badges";
import type { Rcq } from "./schedule-schema";

const HEADINGS = ["Date & time", "Venue & city", "Format"];

/**
 * The edge column: the checkboxes lead while selecting and the chevrons trail while browsing.
 * It is 60px wide in both places (16px of padding on the outer side of the 44px square), so the
 * other columns keep their widths and a wrapped venue name keeps its lines.
 */
const EDGE_COLUMN = "w-15";

/** The id of the table's body of later RCQs. */
const LATER_BODY_ID = "later-rcqs-table";

/**
 * Upcoming RCQs as a table, from 768px up. The later RCQs are a second body of the same table,
 * after a row holding their trigger, so their columns are the table's columns.
 */
export function RcqTable({
  rcqs,
  later,
  behaviour,
}: {
  rcqs: readonly Rcq[];
  later: LaterRcqs;
  behaviour: RowBehaviour;
}) {
  const selecting = behaviour.status === "selecting";
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow className="border-border border-b-2 hover:bg-transparent">
            {selecting ? (
              <TableHead className={EDGE_COLUMN}>
                <span className="sr-only">Select</span>
              </TableHead>
            ) : null}
            {HEADINGS.map((label) => (
              <TableHead
                key={label}
                className="text-foreground px-4 font-mono text-[11px] font-bold tracking-normal uppercase"
              >
                {label}
              </TableHead>
            ))}
            {selecting ? null : (
              <TableHead className={EDGE_COLUMN}>
                <span className="sr-only">Details</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rcqs.map((rcq) => (
            <RcqRow key={rcq.id} rcq={rcq} behaviour={behaviour} />
          ))}
          {later.rcqs.length === 0 ? null : (
            // Not tinted when its trigger is expanded, like the other disclosures' triggers.
            <TableRow className="border-border/15 hover:bg-transparent has-aria-expanded:bg-transparent">
              <TableCell colSpan={HEADINGS.length + 1} className="px-4 py-0">
                <LaterTrigger later={later} controls={LATER_BODY_ID} className="px-0" />
              </TableCell>
            </TableRow>
          )}
        </TableBody>
        {later.rcqs.length === 0 ? null : (
          <TableBody
            id={LATER_BODY_ID}
            hidden={!isShown(later.state)}
            className="border-border/15 border-t"
          >
            {later.rcqs.map((rcq) => (
              <RcqRow key={rcq.id} rcq={rcq} behaviour={behaviour} />
            ))}
          </TableBody>
        )}
      </Table>
    </div>
  );
}

function RcqRow({ rcq, behaviour }: { rcq: Rcq; behaviour: RowBehaviour }) {
  const selecting = behaviour.status === "selecting";
  return (
    <TableRow
      data-testid="rcq-row"
      onClick={() => activateRow(rcq, behaviour)}
      className={cn(
        "border-border/15 hover:bg-muted cursor-pointer",
        isRowSelected(rcq, behaviour) && "bg-selected hover:bg-selected-hover",
      )}
    >
      {selecting ? (
        <TableCell className="py-0 pr-0 pl-4">
          <RcqLeading rcq={rcq} behaviour={behaviour} />
        </TableCell>
      ) : null}
      <TableCell className="px-4 py-2.5 font-mono text-xs">
        <div className="font-bold">
          <RcqDate rcq={rcq} />
        </div>
        <div className="text-muted-foreground">
          <RcqTime rcq={rcq} />
        </div>
        {/* A property of the date, so under it. */}
        {rcq.tentative === true ? (
          <div className="mt-1.5">
            <DateNotFinalBadge />
          </div>
        ) : null}
      </TableCell>
      {/* The one cell that wraps, so a long venue name never widens the table. */}
      <TableCell className="w-full px-4 py-2.5 whitespace-normal">
        <RcqVenue rcq={rcq} behaviour={behaviour} />
        <RcqPlace rcq={rcq} />
        {/* Shown on few RCQs, so under the venue rather than in a mostly empty column. */}
        {rcq.invites === 2 ? (
          <div className="mt-1.5">
            <TwoInvitesBadge />
          </div>
        ) : null}
      </TableCell>
      <TableCell className="px-4 py-2.5">
        <FormatBadge format={rcq.format} />
      </TableCell>
      {selecting ? null : (
        <TableCell className="py-0 pr-4 pl-0 text-right">
          <RcqTrailing behaviour={behaviour} />
        </TableCell>
      )}
    </TableRow>
  );
}
