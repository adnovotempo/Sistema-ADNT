export function notificationPosition(anchor: { right: number; top: number; bottom: number }, viewport: { left: number; top: number; width: number; height: number }) {
  const margin = Math.min(12, viewport.width / 4, viewport.height / 4);
  const width = Math.max(0, Math.min(360, viewport.width - margin * 2));
  const availableHeight = Math.max(0, viewport.height - margin * 2);
  const below = viewport.top + viewport.height - margin - anchor.bottom - 8;
  const above = anchor.top - 8 - viewport.top - margin;
  let maxHeight = Math.min(480, Math.max(below, above, 0));
  let top = below >= 180 ? anchor.bottom + 8 : above >= 180 ? anchor.top - 8 - maxHeight : viewport.top + margin;
  if (below < 180 && above < 180) maxHeight = Math.min(480, availableHeight);
  maxHeight = Math.min(maxHeight, availableHeight);
  top = Math.max(viewport.top + margin, Math.min(top, viewport.top + viewport.height - margin - maxHeight));
  // On phones the panel spans the available viewport, independent of the bell's position.
  const left = viewport.width < 640 ? viewport.left + (viewport.width - width) / 2 : Math.max(viewport.left + margin, Math.min(anchor.right-width,viewport.left+viewport.width-margin-width));
  return { left, top, width, maxHeight };
}
