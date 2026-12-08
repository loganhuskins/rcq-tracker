import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

/**
 * A collapsed-by-default section behind a 44px trigger that exposes its expanded state. The caller
 * leaves it out when it would be empty. The trigger runs the full width of a card that clips its
 * corners, so its focus ring is drawn around the label inside it, where nothing clips it.
 */
export function Disclosure({
  label,
  count,
  triggerClassName,
  children,
}: {
  label: string;
  /** Shown after the label, like "4 RCs". */
  count?: string;
  triggerClassName?: string;
  children: ReactNode;
}) {
  return (
    <Collapsible>
      <CollapsibleTrigger
        className={cn(
          "group flex min-h-11 w-full cursor-pointer items-center text-left text-sm font-bold outline-none",
          triggerClassName,
        )}
      >
        <span className="group-focus-visible:ring-ring -mx-2 inline-flex items-center gap-2 rounded-full px-2 py-1 group-focus-visible:ring-3">
          <ChevronRight
            aria-hidden
            className="size-4 shrink-0 transition-transform group-data-panel-open:rotate-90"
          />
          {label}
          {count === undefined ? null : (
            <span className="text-muted-foreground font-mono text-xs font-medium">{count}</span>
          )}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}
