import { X } from "lucide-react";
import { useRef, type ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";
import { RcqDetailsBody } from "./rcq-details-body";
import type { OpenedBy } from "./rcq-parts";
import { SELECT_EVENTS_ID, UPCOMING_HEADING_ID } from "./rcq-toolbar";
import type { Rcq } from "./schedule-schema";
import { ICON_ACTION, SURFACE } from "./surfaces";
import { useWideViewport } from "./use-wide-viewport";

/**
 * The RCQ whose details are shown, and how they were opened. It stays while they close, so the
 * content does not vanish while the popup animates out.
 */
export type ShownDetails = {
  readonly rcq: Rcq;
  readonly openedBy: OpenedBy;
  readonly status: "open" | "closing";
};

/**
 * Where focus goes when the details close: the RCQ's venue button shown at the current width
 * (the one that opened them may be hidden by a resize since), else "Select events" when the RCQ
 * has become past, else the list's heading.
 */
function focusAfterClose(rcqId: string): HTMLElement | null {
  // In order of preference, not document order.
  const candidates = [
    ...document.querySelectorAll<HTMLElement>(`button[data-venue="${CSS.escape(rcqId)}"]`),
    document.getElementById(SELECT_EVENTS_ID),
    document.getElementById(UPCOMING_HEADING_ID),
  ].filter((element) => element !== null);
  return (
    candidates.find((element) => element.checkVisibility({ visibilityProperty: true })) ?? null
  );
}

const TITLE = "text-xl leading-tight font-extrabold wrap-break-word";
const PLACE = "text-foreground mt-0.5 font-mono text-xs font-bold";
const CLOSE_LABEL = "Close event details";

/** The compact header band: venue as the title, city and state below it, and the close button. */
function DetailsHeader({
  title,
  place,
  close,
}: {
  title: ReactNode;
  place: ReactNode;
  close: ReactNode;
}) {
  return (
    <div className="border-border bg-secondary text-secondary-foreground flex items-start justify-between gap-3 border-b-2 py-4 pr-4 pl-5 [--press-ring:var(--foreground)]">
      <div className="min-w-0 text-left">
        {title}
        {place}
      </div>
      {close}
    </div>
  );
}

/** An RCQ's details: a Dialog from 768px up, a bottom Drawer below. */
export function RcqDetails({
  shown,
  onClose,
}: {
  shown: ShownDetails | null;
  onClose: () => void;
}) {
  const wide = useWideViewport();
  const closeRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  if (shown === null) return null;
  const { rcq, openedBy, status } = shown;
  // A keyboard open starts on the close button, with its ring; a pointer open starts on the popup
  // itself, so no ring shows on a button nobody aimed at. Tab still reaches the close button first.
  const initialFocus = () => (openedBy === "keyboard" ? closeRef.current : popupRef.current);
  const open = status === "open";
  const onOpenChange = (next: boolean) => {
    if (!next) onClose();
  };
  // Focus moves once the popup has gone, after any re-render its closing caused (an RCQ that
  // became past meanwhile has left the list by then).
  const onOpenChangeComplete = (next: boolean) => {
    if (!next) focusAfterClose(rcq.id)?.focus();
  };
  const place = `${rcq.city}, ${rcq.state}`;
  if (wide) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange} onOpenChangeComplete={onOpenChangeComplete}>
        <DialogContent
          ref={popupRef}
          showCloseButton={false}
          initialFocus={initialFocus}
          finalFocus={false}
          className={cn(
            SURFACE,
            "max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] overflow-hidden p-0 sm:max-w-lg",
          )}
        >
          <DetailsHeader
            title={<DialogTitle className={TITLE}>{rcq.venue}</DialogTitle>}
            place={<DialogDescription className={PLACE}>{place}</DialogDescription>}
            close={
              <DialogClose ref={closeRef} className={ICON_ACTION} aria-label={CLOSE_LABEL}>
                <X aria-hidden />
              </DialogClose>
            }
          />
          <RcqDetailsBody rcq={rcq} />
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Drawer open={open} onOpenChange={onOpenChange} onOpenChangeComplete={onOpenChangeComplete}>
      <DrawerContent
        ref={popupRef}
        initialFocus={initialFocus}
        finalFocus={false}
        className="border-border data-[swipe-direction=down]:border-t-2"
      >
        <DetailsHeader
          title={<DrawerTitle className={TITLE}>{rcq.venue}</DrawerTitle>}
          place={<DrawerDescription className={PLACE}>{place}</DrawerDescription>}
          close={
            <DrawerClose ref={closeRef} className={ICON_ACTION} aria-label={CLOSE_LABEL}>
              <X aria-hidden />
            </DrawerClose>
          }
        />
        <RcqDetailsBody rcq={rcq} />
      </DrawerContent>
    </Drawer>
  );
}
