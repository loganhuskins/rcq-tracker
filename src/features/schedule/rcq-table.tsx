import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  activateRow,
  isRowSelected,
  RcqDate,
  RcqPlace,
  RcqTime,
  RcqTrailing,
  RcqVenue,
  type RowBehaviour,
} from "./rcq-parts";
import { FormatBadge, TwoInvitesBadge } from "./schedule-badges";
import type { Rcq } from "./schedule-schema";

const HEADINGS = ["Date & time", "Venue & city", "Format", "Invites"];

/** Upcoming RCQs as a table, from 768px up. */
export function RcqTable({ rcqs, behaviour }: { rcqs: readonly Rcq[]; behaviour: RowBehaviour }) {
  return (
    <div className="hidden md:block">
      <Table>
        <TableHeader>
          <TableRow className="border-border border-b-2 hover:bg-transparent">
            {HEADINGS.map((label) => (
              <TableHead
                key={label}
                className="text-foreground px-4 font-mono text-[11px] font-bold tracking-normal uppercase"
              >
                {label}
              </TableHead>
            ))}
            <TableHead className="w-15">
              <span className="sr-only">
                {behaviour.status === "selecting" ? "Select" : "Details"}
              </span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rcqs.map((rcq) => (
            <TableRow
              key={rcq.id}
              data-testid="rcq-row"
              onClick={(event) => activateRow(rcq, behaviour, event.currentTarget)}
              className={cn(
                "border-border/15 hover:bg-muted cursor-pointer",
                isRowSelected(rcq, behaviour) && "bg-secondary/25 hover:bg-secondary/35",
              )}
            >
              <TableCell className="px-4 py-2.5 font-mono text-xs">
                <div className="font-bold">
                  <RcqDate rcq={rcq} />
                </div>
                <div className="text-muted-foreground">
                  <RcqTime rcq={rcq} />
                </div>
              </TableCell>
              {/* The one cell that wraps, so a long venue name never widens the table. */}
              <TableCell className="w-full px-4 py-2.5 whitespace-normal">
                <RcqVenue rcq={rcq} behaviour={behaviour} />
                <RcqPlace rcq={rcq} />
              </TableCell>
              <TableCell className="px-4 py-2.5">
                <FormatBadge format={rcq.format} />
              </TableCell>
              <TableCell className="px-4 py-2.5">
                <TwoInvitesBadge invites={rcq.invites} />
              </TableCell>
              <TableCell className="py-0 pr-2 pl-0 text-right">
                <RcqTrailing rcq={rcq} behaviour={behaviour} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
