import { useLayoutEffect, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

/**
 * One floating layer for every dropdown in the app (selects, autocomplete).
 * It renders in a portal on <body>, so no card's overflow or stacking context
 * can clip or cover it, and is positioned against its anchor with
 * `position: fixed`: below it when there is room, above it otherwise, kept
 * inside the viewport, and following the anchor on scroll and resize.
 */
export function Floating({
  anchor,
  open,
  children,
  maxHeight = 320,
  className,
}: {
  anchor: RefObject<HTMLElement | null>;
  open: boolean;
  children: ReactNode;
  maxHeight?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [style, setStyle] = useState<CSSProperties & { placement?: 'below' | 'above' }>({});

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const el = anchor.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const gap = 6;
      const below = vh - r.bottom - gap - 8;
      const above = r.top - gap - 8;
      const placeBelow = below >= Math.min(maxHeight, 220) || below >= above;
      const height = Math.max(120, Math.min(maxHeight, placeBelow ? below : above));
      const width = Math.min(r.width, vw - 16);
      const left = Math.min(Math.max(8, r.left), vw - width - 8);
      setStyle(
        placeBelow
          ? { top: r.bottom + gap, left, width, maxHeight: height, placement: 'below' }
          : { bottom: vh - r.top + gap, left, width, maxHeight: height, placement: 'above' },
      );
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, anchor, maxHeight]);

  const { placement, ...pos } = style;
  const from = placement === 'above' ? 6 : -6;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: from, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: from, scale: 0.98 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          style={{ position: 'fixed', zIndex: 1100, transformOrigin: placement === 'above' ? 'bottom center' : 'top center', ...pos }}
          className={
            'flex flex-col overflow-hidden rounded-lg border border-line-strong bg-surface-2 text-ink shadow-[0_24px_60px_-12px_rgb(0_0_0/0.75)] ' + (className ?? '')
          }
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
