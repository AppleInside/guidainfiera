/**
 * Solid band pinned to the top edge of the screens without the search header.
 * iOS 26 blurs whatever scrolls under the status bar unless an opaque pinned element
 * is there; it has to be a real element, not a pseudo-element, to be picked up reliably.
 */
export function TopStrip() {
  return <div className="top-strip" aria-hidden="true" />;
}
