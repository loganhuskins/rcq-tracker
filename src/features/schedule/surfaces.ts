/** A surface (section card): the theme's black border and hard offset shadow, in place of the Card's ring. */
export const SURFACE = "gap-0 border-2 border-border py-0 shadow ring-0";

/**
 * A section card's coloured header band, running to the card's edges. A control on it rings in
 * black, which stands out on every band colour.
 */
export const BAND = "border-border border-b-2 px-5 py-3 [--press-ring:var(--foreground)]";

/** A 44px icon link or button with the shared press treatment. */
export const ICON_ACTION =
  "press inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-card hover:bg-muted [&_svg]:size-4";
