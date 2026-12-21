import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

const MAX_SCALE = 5;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

interface View { scale: number; x: number; y: number }
const REST: View = { scale: 1, x: 0, y: 0 };

/** Full-screen photo: pinch or wheel to zoom, drag to move, swipe down or the button to close. */
export function PhotoViewer({ src, alt, onClose }: { src: string | null; alt: string; onClose: () => void }) {
  if (typeof document === "undefined") return null;
  // The stage is mounted per opening, so every photo starts unzoomed.
  return createPortal(<AnimatePresence>{src && <PhotoStage key={src} src={src} alt={alt} onClose={onClose} />}</AnimatePresence>, document.body);
}

function PhotoStage({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const [view, setView] = useState<View>(REST);
  const [dragging, setDragging] = useState(false);
  const viewRef = useRef(view);
  viewRef.current = view;
  const stage = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ kind: "pan" | "pinch"; start: View; x: number; y: number; distance: number } | null>(null);
  const lastTap = useRef(0);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [src, onClose]);

  // React registers wheel listeners as passive, so the page would scroll behind the photo.
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
      zoomAt(event.clientX, event.clientY, viewRef.current.scale * Math.exp(-delta * 0.002));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [src]);

  const zoomAt = (clientX: number, clientY: number, target: number) => {
    const rect = stage.current?.getBoundingClientRect();
    if (!rect) return;
    const current = viewRef.current;
    const scale = clamp(target, 1, MAX_SCALE);
    if (scale === 1) { setView(REST); return; }
    const px = clientX - rect.left - rect.width / 2;
    const py = clientY - rect.top - rect.height / 2;
    const k = scale / current.scale;
    setView({ scale, x: px - (px - current.x) * k, y: py - (py - current.y) * k });
  };

  const startGesture = () => {
    const points = [...pointers.current.values()];
    if (points.length >= 2) {
      gesture.current = {
        kind: "pinch", start: viewRef.current,
        x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2,
        distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) || 1,
      };
    } else if (points.length === 1) {
      gesture.current = { kind: "pan", start: viewRef.current, x: points[0].x, y: points[0].y, distance: 1 };
    } else gesture.current = null;
  };

  const onPointerDown = (event: React.PointerEvent) => {
    if ((event.target as HTMLElement).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    setDragging(true);
    startGesture();
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (!pointers.current.has(event.pointerId) || !gesture.current) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointers.current.values()];
    const g = gesture.current;
    if (g.kind === "pinch" && points.length >= 2) {
      const rect = stage.current?.getBoundingClientRect();
      if (!rect) return;
      const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const scale = clamp(g.start.scale * (distance / g.distance), 1, MAX_SCALE);
      const px = g.x - rect.left - rect.width / 2;
      const py = g.y - rect.top - rect.height / 2;
      const k = scale / g.start.scale;
      setView({ scale, x: px - (px - g.start.x) * k, y: py - (py - g.start.y) * k });
    } else if (g.kind === "pan") {
      const dx = event.clientX - g.x;
      const dy = event.clientY - g.y;
      // At rest the photo only follows the finger downwards, as a swipe to close.
      setView(g.start.scale > 1 ? { scale: g.start.scale, x: g.start.x + dx, y: g.start.y + dy } : { scale: 1, x: 0, y: Math.max(0, dy) });
    }
  };

  const onPointerUp = (event: React.PointerEvent) => {
    if (!pointers.current.has(event.pointerId)) return;
    const g = gesture.current;
    const moved = g ? Math.hypot(event.clientX - g.x, event.clientY - g.y) : 0;
    pointers.current.delete(event.pointerId);
    if (pointers.current.size === 0) {
      setDragging(false);
      const current = viewRef.current;
      if (current.scale === 1 && current.y > 110) { onClose(); return; }
      if (current.scale === 1) setView(REST);
      if (g?.kind === "pan" && moved < 8) {
        const now = Date.now();
        if (now - lastTap.current < 300) zoomAt(event.clientX, event.clientY, current.scale > 1 ? 1 : 2.5);
        lastTap.current = now;
      }
    }
    startGesture();
  };

  const fade = view.scale === 1 ? clamp(1 - view.y / 400, 0.35, 1) : 1;

  return (
        <motion.div
          role="dialog" aria-modal="true" aria-label={alt} data-testid="photo-viewer"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[120]"
        >
          <div className="absolute inset-0 bg-photo" style={{ opacity: fade }} />
          <div
            ref={stage}
            className="absolute inset-0 flex touch-none select-none items-center justify-center overflow-hidden"
            onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
          >
            <div
              data-testid="photo-viewer-image" data-scale={view.scale.toFixed(2)}
              className="flex h-full w-full items-center justify-center"
              style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`, transition: dragging ? "none" : "transform 0.2s ease-out" }}
            >
              <motion.img
                src={src} alt={alt} draggable={false}
                initial={{ scale: 0.86, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 26 }}
                className="max-h-full max-w-full object-contain"
              />
            </div>
          </div>
          <button
            type="button" onClick={onClose} aria-label="Закрыть фотографию"
            className="photo-glass absolute right-4 grid h-11 w-11 place-items-center rounded-full"
            style={{ top: "calc(env(safe-area-inset-top, 0px) + 1rem)" }}
          >
            <X size={20} />
          </button>
        </motion.div>
  );
}
