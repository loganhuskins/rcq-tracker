import { ChevronRight } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

/** A 44px trigger that runs the full width of its card. */
const TRIGGER =
  "group flex min-h-11 w-full cursor-pointer items-center text-left text-sm font-bold outline-none";

/**
 * The trigger's chevron, label and count. The trigger runs the full width of a card that clips its
 * corners, so its focus ring is drawn around this label inside it, where nothing clips it.
 */
function TriggerLabel({
  label,
  count,
  chevronClassName,
}: {
  label: string;
  count: string | undefined;
  chevronClassName: string;
}) {
  return (
    <span className="group-focus-visible:ring-ring -mx-2 inline-flex items-center gap-2 rounded-full px-2 py-1 group-focus-visible:ring-3">
      <ChevronRight
        aria-hidden
        className={cn("size-4 shrink-0 transition-transform", chevronClassName)}
      />
      {label}
      {count === undefined ? null : (
        <span className="text-muted-foreground font-mono text-xs font-medium">{count}</span>
      )}
    </span>
  );
}

/**
 * A collapsed-by-default section behind a 44px trigger that exposes its expanded state. The caller
 * leaves it out when it would be empty.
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
      <CollapsibleTrigger className={cn(TRIGGER, triggerClassName)}>
        <TriggerLabel
          label={label}
          count={count}
          chevronClassName="group-data-panel-open:rotate-90"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}

/**
 * Where a DisclosureButton's content stands: closed, open, or held open by something else (such
 * as selection, which needs every RCQ in view), when the trigger cannot close it.
 */
export type DisclosureState = "closed" | "open" | "held";

/** The content shows when open or held open. */
export function isShown(state: DisclosureState): boolean {
  switch (state) {
    case "closed":
      return false;
    case "open":
    case "held":
      return true;
    default: {
      const unreachable: never = state;
      return unreachable;
    }
  }
}

/**
 * A Disclosure's trigger alone, for content the caller places and shows itself, such as rows of a
 * table that must stay in that table. It looks and behaves like the Disclosure's: a button that
 * exposes its expanded state and names what it controls. Held open, it is disabled and muted.
 */
export function DisclosureButton({
  label,
  count,
  state,
  controls,
  onToggle,
  className,
  ref,
}: {
  label: string;
  count: string;
  state: DisclosureState;
  ref: Ref<HTMLButtonElement>;
  /** The id of the content it shows and hides. */
  controls: string;
  onToggle: () => void;
  className: string;
}) {
  const shown = isShown(state);
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={shown}
      aria-controls={controls}
      disabled={state === "held"}
      onClick={onToggle}
      className={cn(TRIGGER, "disabled:text-muted-foreground disabled:cursor-default", className)}
    >
      <TriggerLabel label={label} count={count} chevronClassName={shown ? "rotate-90" : ""} />
    </button>
  );
}
