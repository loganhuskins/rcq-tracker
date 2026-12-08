import { X } from "lucide-react";
import type { ReactNode } from "react";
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
import type { Rcq } from "./schedule-schema";
import { ICON_ACTION, SURFACE } from "./surfaces";
import { useWideViewport } from "./use-wide-viewport";

/**
 * The RCQ whose details are shown, and the venue button that opened them, which gets focus back
 * on close. It stays after closing so the content does not vanish while the popup animates out.
 */
export type ShownDetails = {
  readonly rcq: Rcq;
  readonly opener: HTMLElement;
  readonly open: boolean;
};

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
    <div className="border-border bg-secondary text-secondary-foreground flex items-start justify-between gap-3 border-b-2 py-4 pr-4 pl-5">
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
  if (shown === null) return null;
  const { rcq, opener, open } = shown;
  const onOpenChange = (next: boolean) => {
    if (!next) onClose();
  };
  const place = `${rcq.city}, ${rcq.state}`;
  if (wide) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          showCloseButton={false}
          finalFocus={() => opener}
          className={cn(SURFACE, "overflow-hidden p-0 sm:max-w-lg")}
        >
          <DetailsHeader
            title={<DialogTitle className={TITLE}>{rcq.venue}</DialogTitle>}
            place={<DialogDescription className={PLACE}>{place}</DialogDescription>}
            close={
              <DialogClose className={ICON_ACTION} aria-label={CLOSE_LABEL}>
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
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent
        finalFocus={() => opener}
        className="border-border data-[swipe-direction=down]:border-t-2"
      >
        <DetailsHeader
          title={<DrawerTitle className={TITLE}>{rcq.venue}</DrawerTitle>}
          place={<DrawerDescription className={PLACE}>{place}</DrawerDescription>}
          close={
            <DrawerClose className={ICON_ACTION} aria-label={CLOSE_LABEL}>
              <X aria-hidden />
            </DrawerClose>
          }
        />
        <RcqDetailsBody rcq={rcq} />
      </DrawerContent>
    </Drawer>
  );
}
