import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, Check, ChevronsDownUp, ChevronsUpDown, Crosshair, Loader2, Maximize, Minimize, Minus, Palette, Pencil, Plus, Redo2, Trash2, Undo2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFinance } from "@/contexts/FinanceContext";
import { History } from "@/lib/mindmap/history";
import { bounds, childCount, hiddenIds, linkPath, nextChildPosition, subtreeIds, type MapNode } from "@/lib/mindmap/tree";
import { toast } from "sonner";

interface MindMapProps {
  noteId: string;
  noteText: string;
  onBack: () => void;
}

const NODE_W = 172;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 2.5;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

const COLORS: { key: string; hsl: string; ru: string; en: string }[] = [
  { key: "green", hsl: "152 70% 45%", ru: "Зелёный", en: "Green" },
  { key: "blue", hsl: "214 90% 60%", ru: "Синий", en: "Blue" },
  { key: "purple", hsl: "268 78% 66%", ru: "Фиолетовый", en: "Purple" },
  { key: "orange", hsl: "26 94% 57%", ru: "Оранжевый", en: "Orange" },
  { key: "yellow", hsl: "45 92% 56%", ru: "Жёлтый", en: "Yellow" },
  { key: "red", hsl: "0 82% 62%", ru: "Красный", en: "Red" },
  { key: "gray", hsl: "220 10% 60%", ru: "Серый", en: "Gray" },
];
const colorOf = (key: string, alpha = 1) => `hsl(${(COLORS.find((color) => color.key === key) ?? COLORS[0]).hsl} / ${alpha})`;

interface View { zoom: number; x: number; y: number }
type Patch = Partial<Pick<MapNode, "title" | "color" | "collapsed" | "position_x" | "position_y">>;

const MindMap = ({ noteId, noteText, onBack }: MindMapProps) => {
  const { t } = useFinance();
  const [nodes, setNodes] = useState<MapNode[]>([]);
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [view, setView] = useState<View>({ zoom: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const [smooth, setSmooth] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [pending, setPending] = useState(0);
  const [, setTick] = useState(0);
  const history = useRef(new History()).current;
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<
    | { kind: "pan"; x: number; y: number; start: View; moved: boolean }
    | { kind: "pinch"; cx: number; cy: number; distance: number; start: View }
    | { kind: "node"; id: string; x: number; y: number; origin: Record<string, { x: number; y: number }>; moved: boolean }
    | null
  >(null);
  const ready = useRef(false);

  // ---------- storage ----------
  const run = useCallback(async (work: () => PromiseLike<{ error: unknown }>) => {
    setPending((count) => count + 1);
    const { error } = await work();
    setPending((count) => count - 1);
    if (error) toast.error(t("Не удалось сохранить изменение", "Could not save the change"));
    return !error;
  }, [t]);

  const insertRows = useCallback((rows: MapNode[]) => {
    setNodes((current) => [...current.filter((node) => !rows.some((row) => row.id === node.id)), ...rows]);
    return run(() => supabase.from("mind_map_nodes").insert(rows.map(({ view_zoom, view_offset_x, view_offset_y, ...row }) => row) as never));
  }, [run]);

  const deleteRows = useCallback((ids: string[]) => {
    setNodes((current) => current.filter((node) => !ids.includes(node.id)));
    return run(() => supabase.from("mind_map_nodes").delete().in("id", ids));
  }, [run]);

  const patchRows = useCallback((patches: { id: string; patch: Patch }[]) => {
    setNodes((current) => current.map((node) => {
      const found = patches.find((item) => item.id === node.id);
      return found ? { ...node, ...found.patch } : node;
    }));
    return run(async () => {
      const results = await Promise.all(patches.map((item) => supabase.from("mind_map_nodes").update(item.patch).eq("id", item.id)));
      return { error: results.find((result) => result.error)?.error ?? null };
    });
  }, [run]);

  const record = (undo: () => unknown, redo: () => unknown) => {
    history.push({ undo: async () => { await undo(); }, redo: async () => { await redo(); } });
    setTick((value) => value + 1);
  };

  // ---------- loading ----------
  const load = useCallback(async () => {
    setLoading(true); setFailed(false);
    const { data, error } = await supabase.from("mind_map_nodes").select("*").eq("note_id", noteId).order("created_at", { ascending: true });
    if (error) { setFailed(true); setLoading(false); return; }
    let rows = (data ?? []) as unknown as MapNode[];
    if (!rows.length) {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) { setFailed(true); setLoading(false); return; }
      const title = (noteText || "Mind Map").split("\n")[0].slice(0, 60);
      const { data: created, error: createError } = await supabase.from("mind_map_nodes")
        .insert({ user_id: uid, note_id: noteId, parent_id: null, title, description: noteText, position_x: 0, position_y: 0, is_root: true })
        .select().single();
      if (createError || !created) { setFailed(true); setLoading(false); return; }
      rows = [created as unknown as MapNode];
    }
    setNodes(rows);
    setLoading(false);
  }, [noteId, noteText]);

  useEffect(() => { load(); }, [load]);

  const hidden = useMemo(() => hiddenIds(nodes), [nodes]);
  const visible = useMemo(() => nodes.filter((node) => !hidden.has(node.id)), [nodes, hidden]);
  const root = nodes.find((node) => node.is_root) ?? null;
  const selected = nodes.find((node) => node.id === selectedId) ?? null;

  // ---------- view ----------
  const moveView = (next: View, animated = false) => {
    if (animated) { setSmooth(true); window.setTimeout(() => setSmooth(false), 380); }
    setView(next);
  };

  const fit = useCallback((animated = true) => {
    const rect = canvas.current?.getBoundingClientRect();
    const box = bounds(nodesRef.current.filter((node) => !hiddenIds(nodesRef.current).has(node.id)));
    if (!rect || !box) return;
    const whole = Math.min((rect.width - 32) / (box.maxX - box.minX), (rect.height - 150) / (box.maxY - box.minY), 1);
    // A map too large to read when shown whole opens on its centre at a readable size; the rest is reached by panning.
    if (whole < 0.75) {
      const centre = nodesRef.current.find((node) => node.is_root) ?? nodesRef.current[0];
      moveView({ zoom: 0.75, x: rect.width / 2 - centre.position_x * 0.75, y: rect.height / 2 - centre.position_y * 0.75 }, animated);
      return;
    }
    const zoom = clamp(whole, MIN_ZOOM, MAX_ZOOM);
    moveView({ zoom, x: rect.width / 2 - ((box.minX + box.maxX) / 2) * zoom, y: rect.height / 2 - ((box.minY + box.maxY) / 2) * zoom }, animated);
  }, []);

  // The saved position opens the map where the user left it; a map never opened before is fitted to the screen.
  useEffect(() => {
    if (loading || ready.current || !root) return;
    ready.current = true;
    const untouched = (root.view_offset_x ?? 0) === 0 && (root.view_offset_y ?? 0) === 0 && (root.view_zoom ?? 1) === 1;
    if (untouched) fit(false);
    else setView({ zoom: clamp(root.view_zoom ?? 1, MIN_ZOOM, MAX_ZOOM), x: root.view_offset_x ?? 0, y: root.view_offset_y ?? 0 });
  }, [loading, root, fit]);

  useEffect(() => {
    if (!ready.current || !root) return;
    const rootId = root.id;
    const timer = window.setTimeout(() => {
      supabase.from("mind_map_nodes").update({ view_zoom: view.zoom, view_offset_x: view.x, view_offset_y: view.y }).eq("id", rootId).then(() => undefined);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [view, root?.id]);

  const zoomAt = (px: number, py: number, target: number, animated = false) => {
    const current = viewRef.current;
    const zoom = clamp(target, MIN_ZOOM, MAX_ZOOM);
    const k = zoom / current.zoom;
    moveView({ zoom, x: px - (px - current.x) * k, y: py - (py - current.y) * k }, animated);
  };

  const zoomBy = (factor: number) => {
    const rect = canvas.current?.getBoundingClientRect();
    if (rect) zoomAt(rect.width / 2, rect.height / 2, viewRef.current.zoom * factor, true);
  };

  // React's wheel listener is passive, so the page would scroll and pinch would zoom the whole browser.
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
      zoomAt(event.clientX - rect.left, event.clientY - rect.top, viewRef.current.zoom * Math.exp(-delta * (event.ctrlKey ? 0.01 : 0.0015)));
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, []);

  // ---------- actions ----------
  const startEditing = (node: MapNode) => { setSelectedId(node.id); setEditingId(node.id); setEditText(node.title); setPaletteOpen(false); };

  const addChild = async (parent: MapNode) => {
    const grandparent = nodesRef.current.find((node) => node.id === parent.parent_id) ?? null;
    const position = nextChildPosition(parent, grandparent, childCount(nodesRef.current, parent.id));
    const node: MapNode = {
      id: crypto.randomUUID(), user_id: parent.user_id, note_id: noteId, parent_id: parent.id,
      title: t("Новая ветка", "New branch"), description: "", position_x: position.x, position_y: position.y,
      is_root: false, color: parent.is_root ? COLORS[childCount(nodesRef.current, parent.id) % COLORS.length].key : parent.color || "green", collapsed: false,
    };
    const wasCollapsed = parent.collapsed;
    if (wasCollapsed) patchRows([{ id: parent.id, patch: { collapsed: false } }]);
    const ok = await insertRows([node]);
    if (!ok) { setNodes((current) => current.filter((item) => item.id !== node.id)); return; }
    record(() => deleteRows([node.id]), () => insertRows([{ ...node, ...(nodesRef.current.find((item) => item.id === node.id) ?? {}) }]));
    startEditing(node);
  };

  const removeNode = (node: MapNode) => {
    if (node.is_root) { toast.error(t("Центральный узел удалить нельзя", "The central node cannot be deleted")); return; }
    const ids = subtreeIds(nodesRef.current, node.id);
    const rows = ids.map((id) => nodesRef.current.find((item) => item.id === id)!).filter(Boolean);
    deleteRows(ids);
    setSelectedId(null); setEditingId(null);
    record(() => insertRows(rows), () => deleteRows(ids));
  };

  const commitTitle = () => {
    const node = nodesRef.current.find((item) => item.id === editingId);
    setEditingId(null);
    if (!node) return;
    const title = editText.trim() || t("Без названия", "Untitled");
    if (title === node.title) return;
    const before = node.title;
    patchRows([{ id: node.id, patch: { title } }]);
    record(() => patchRows([{ id: node.id, patch: { title: before } }]), () => patchRows([{ id: node.id, patch: { title } }]));
  };

  // A colour belongs to the whole branch, so it is applied to the node and everything below it.
  const recolor = (node: MapNode, color: string) => {
    const ids = subtreeIds(nodesRef.current, node.id);
    const before = ids.map((id) => ({ id, patch: { color: nodesRef.current.find((item) => item.id === id)?.color ?? "green" } }));
    const after = ids.map((id) => ({ id, patch: { color } }));
    patchRows(after); setPaletteOpen(false);
    record(() => patchRows(before), () => patchRows(after));
  };

  const toggleCollapse = (node: MapNode) => {
    const next = !node.collapsed;
    patchRows([{ id: node.id, patch: { collapsed: next } }]);
    record(() => patchRows([{ id: node.id, patch: { collapsed: !next } }]), () => patchRows([{ id: node.id, patch: { collapsed: next } }]));
  };

  const undo = async () => { await history.undo(); setTick((value) => value + 1); };
  const redo = async () => { await history.redo(); setTick((value) => value + 1); };

  // ---------- gestures: one finger drags a node or the canvas, two fingers zoom ----------
  const local = (event: { clientX: number; clientY: number }) => {
    const rect = canvas.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest("button, input, [data-map-ui]")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const centre = local({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 });
      gesture.current = { kind: "pinch", cx: centre.x, cy: centre.y, distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, start: viewRef.current };
      return;
    }
    const nodeId = target.closest<HTMLElement>("[data-node-id]")?.dataset.nodeId;
    if (nodeId && editingId !== nodeId) {
      const origin = Object.fromEntries(subtreeIds(nodesRef.current, nodeId).map((id) => {
        const node = nodesRef.current.find((item) => item.id === id)!;
        return [id, { x: node.position_x, y: node.position_y }];
      }));
      gesture.current = { kind: "node", id: nodeId, x: event.clientX, y: event.clientY, origin, moved: false };
    } else {
      gesture.current = { kind: "pan", x: event.clientX, y: event.clientY, start: viewRef.current, moved: false };
    }
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.kind === "pinch") {
      const [a, b] = [...pointers.current.values()];
      if (!b) return;
      const zoom = clamp(g.start.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / g.distance), MIN_ZOOM, MAX_ZOOM);
      const k = zoom / g.start.zoom;
      setView({ zoom, x: g.cx - (g.cx - g.start.x) * k, y: g.cy - (g.cy - g.start.y) * k });
      return;
    }
    const dx = event.clientX - g.x;
    const dy = event.clientY - g.y;
    if (!g.moved && Math.hypot(dx, dy) < 6) return;
    g.moved = true;
    if (g.kind === "pan") { setView({ zoom: g.start.zoom, x: g.start.x + dx, y: g.start.y + dy }); return; }
    const zoom = viewRef.current.zoom;
    setNodes((current) => current.map((node) => g.origin[node.id] ? { ...node, position_x: g.origin[node.id].x + dx / zoom, position_y: g.origin[node.id].y + dy / zoom } : node));
  };

  const onPointerUp = (event: React.PointerEvent) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.delete(event.pointerId);
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.kind === "pinch") {
      // Lifting one of two fingers continues as a pan with the remaining one.
      const rest = [...pointers.current.values()][0];
      if (rest) gesture.current = { kind: "pan", x: rest.x, y: rest.y, start: viewRef.current, moved: true };
      return;
    }
    if (g.kind === "pan") { if (!g.moved) { setSelectedId(null); setPaletteOpen(false); if (editingId) commitTitle(); } return; }
    if (!g.moved) {
      if (editingId && editingId !== g.id) commitTitle();
      setPaletteOpen(false);
      setSelectedId((current) => current === g.id ? null : g.id);
      return;
    }
    const before = Object.entries(g.origin).map(([id, point]) => ({ id, patch: { position_x: point.x, position_y: point.y } }));
    const after = Object.keys(g.origin).map((id) => {
      const node = nodesRef.current.find((item) => item.id === id)!;
      return { id, patch: { position_x: node.position_x, position_y: node.position_y } };
    });
    patchRows(after);
    record(() => patchRows(before), () => patchRows(after));
  };

  // ---------- keyboard ----------
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest("input, textarea")) return;
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.key.toLowerCase() === "z") { event.preventDefault(); if (event.shiftKey) redo(); else undo(); return; }
      if (mod && event.key.toLowerCase() === "y") { event.preventDefault(); redo(); return; }
      const node = nodesRef.current.find((item) => item.id === selectedId);
      if (!node) return;
      if (event.key === "Tab") { event.preventDefault(); addChild(node); }
      if (event.key === "Enter" || event.key === "F2") { event.preventDefault(); startEditing(node); }
      if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); removeNode(node); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ---------- full screen ----------
  const toggleImmersive = async () => {
    const next = !immersive;
    setImmersive(next);
    try {
      if (next) await container.current?.requestFullscreen?.();
      else if (document.fullscreenElement) await document.exitFullscreen();
    } catch { /* The map still fills the app window when the browser refuses full screen. */ }
  };
  useEffect(() => {
    const onChange = () => { if (!document.fullscreenElement) setImmersive(false); };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const close = async () => {
    if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch { /* ignore */ } }
    onBack();
  };

  const tool = "grid h-10 w-10 place-items-center rounded-xl text-foreground transition-colors hover:bg-secondary disabled:opacity-30";
  const menuButton = "grid h-10 w-10 place-items-center rounded-xl transition-colors hover:bg-secondary";

  return createPortal(
    <div ref={container} className="fixed inset-0 z-50 bg-background" data-testid="mind-map">
      <div
        ref={canvas} data-testid="map-canvas" data-zoom={view.zoom.toFixed(3)}
        className="map-canvas absolute inset-0 touch-none select-none overflow-clip"
        // Focusing a node outside the screen must not scroll the canvas itself: only the map moves.
        onScroll={(event) => { event.currentTarget.scrollLeft = 0; event.currentTarget.scrollTop = 0; }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        style={{ backgroundSize: `100% 100%, ${26 * view.zoom}px ${26 * view.zoom}px`, backgroundPosition: `0 0, ${view.x}px ${view.y}px` }}
      >
        {loading && <div className="absolute inset-0 grid place-items-center text-muted-foreground"><Loader2 className="animate-spin" /></div>}
        {failed && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center" data-map-ui>
            <div className="space-y-3"><p className="text-sm text-muted-foreground">{t("Не удалось открыть карту.", "Could not open the map.")}</p>
              <button type="button" onClick={load} className="rounded-xl bg-secondary px-4 py-2 text-sm font-medium">{t("Повторить", "Retry")}</button></div>
          </div>
        )}

        <div className="absolute left-0 top-0" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`, transformOrigin: "0 0", transition: smooth ? "transform 0.36s cubic-bezier(0.22, 0.8, 0.26, 1)" : "none", willChange: "transform" }}>
          <svg className="pointer-events-none absolute overflow-visible" width="1" height="1" aria-hidden>
            {visible.map((node) => {
              const parent = node.parent_id ? nodes.find((item) => item.id === node.parent_id) : null;
              if (!parent) return null;
              return <path key={node.id} d={linkPath({ x: parent.position_x, y: parent.position_y }, { x: node.position_x, y: node.position_y })} fill="none" stroke={colorOf(node.color, 0.6)} strokeWidth={2.2} strokeLinecap="round" />;
            })}
          </svg>

          {visible.map((node) => {
            const isSelected = node.id === selectedId;
            const children = childCount(nodes, node.id);
            const below = node.collapsed ? subtreeIds(nodes, node.id).length - 1 : 0;
            return (
              <div
                key={node.id} data-node-id={node.id} data-testid="map-node" data-root={node.is_root} data-selected={isSelected}
                className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing ${isSelected ? "z-20" : "z-10"}`}
                style={{ left: node.position_x, top: node.position_y, width: node.is_root ? NODE_W + 28 : NODE_W }}
              >
                <div
                  className={`animate-node-in rounded-2xl px-3.5 text-center transition-shadow duration-300 ${node.is_root ? "py-4 text-[15px] font-semibold text-primary-foreground" : "map-glass py-2.5 text-[13px] font-medium text-foreground"}`}
                  style={node.is_root
                    ? { background: "linear-gradient(135deg, hsl(var(--primary)), hsl(var(--primary) / 0.72))", boxShadow: `0 0 0 ${isSelected ? 3 : 7}px hsl(var(--primary) / ${isSelected ? 0.55 : 0.14}), 0 20px 44px -14px hsl(var(--primary) / 0.7)` }
                    : { borderColor: colorOf(node.color, isSelected ? 1 : 0.55), boxShadow: isSelected ? `0 0 0 1.5px ${colorOf(node.color)}, 0 0 30px ${colorOf(node.color, 0.45)}` : undefined }}
                >
                  {editingId === node.id ? (
                    <input
                      autoFocus value={editText} maxLength={120} aria-label={t("Текст узла", "Node text")}
                      onChange={(event) => setEditText(event.target.value)} onBlur={commitTitle}
                      onKeyDown={(event) => { if (event.key === "Enter") commitTitle(); if (event.key === "Escape") setEditingId(null); event.stopPropagation(); }}
                      className="w-full bg-transparent text-center outline-none"
                    />
                  ) : (
                    <p className="break-words leading-snug" onDoubleClick={() => startEditing(node)}>
                      {!node.is_root && <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ backgroundColor: colorOf(node.color) }} />}
                      {node.title}
                    </p>
                  )}
                </div>
                {below > 0 && <span className="absolute -right-2 -top-2 grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[11px] font-semibold text-background" style={{ backgroundColor: colorOf(node.color) }} data-testid="map-collapsed-count">+{below}</span>}

                {isSelected && editingId !== node.id && (
                  <div data-map-ui data-testid="map-node-menu" className="absolute bottom-full left-1/2 mb-2 flex flex-col items-center gap-1.5" style={{ transform: `translateX(-50%) scale(${1 / view.zoom})`, transformOrigin: "50% 100%" }}>
                    {paletteOpen && (
                      <div className="map-glass flex gap-1.5 rounded-2xl p-2 animate-in fade-in zoom-in-95">
                        {COLORS.map((color) => (
                          <button key={color.key} type="button" onClick={() => recolor(node, color.key)} aria-label={t(color.ru, color.en)} aria-pressed={node.color === color.key}
                            className="h-8 w-8 rounded-full border-2 transition-transform active:scale-90" style={{ backgroundColor: colorOf(color.key), borderColor: node.color === color.key ? "hsl(var(--foreground))" : "transparent" }} />
                        ))}
                      </div>
                    )}
                    <div className="map-glass flex gap-0.5 rounded-2xl p-1 animate-in fade-in zoom-in-95">
                      <button type="button" className={menuButton} onClick={() => addChild(node)} aria-label={t("Добавить ветку", "Add branch")}><Plus size={18} /></button>
                      <button type="button" className={menuButton} onClick={() => startEditing(node)} aria-label={t("Переименовать", "Rename")}><Pencil size={16} /></button>
                      {!node.is_root && <button type="button" className={menuButton} onClick={() => setPaletteOpen((value) => !value)} aria-label={t("Цвет ветки", "Branch colour")} aria-pressed={paletteOpen}><Palette size={16} /></button>}
                      {children > 0 && <button type="button" className={menuButton} onClick={() => toggleCollapse(node)} aria-label={node.collapsed ? t("Развернуть ветку", "Expand branch") : t("Свернуть ветку", "Collapse branch")}>{node.collapsed ? <ChevronsUpDown size={17} /> : <ChevronsDownUp size={17} />}</button>}
                      {!node.is_root && <button type="button" className={`${menuButton} text-destructive`} onClick={() => removeNode(node)} aria-label={t("Удалить ветку", "Delete branch")}><Trash2 size={16} /></button>}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Chrome: a single slim bar on top and thumb-reach controls at the bottom, so the map keeps the screen. */}
      {!immersive && (
        <div data-map-ui className="map-glass absolute left-3 right-3 flex items-center gap-1 rounded-2xl p-1.5" style={{ top: "calc(env(safe-area-inset-top, 0px) + 0.75rem)" }}>
          <button type="button" onClick={close} className={tool} aria-label={t("Назад в дневник", "Back to the diary")}><ArrowLeft size={18} /></button>
          <div className="min-w-0 flex-1 px-1">
            <p className="truncate text-sm font-semibold text-foreground">{root?.title ?? "Mind Map"}</p>
            <p className="flex items-center gap-1 text-[11px] text-muted-foreground" data-testid="map-save-status" aria-live="polite">
              {pending > 0 ? <><Loader2 size={10} className="animate-spin" />{t("Сохраняю…", "Saving…")}</> : <><Check size={10} />{t("Все изменения сохранены", "All changes saved")}</>}
            </p>
          </div>
          <button type="button" onClick={undo} disabled={!history.canUndo} className={tool} aria-label={t("Отменить", "Undo")}><Undo2 size={17} /></button>
          <button type="button" onClick={redo} disabled={!history.canRedo} className={tool} aria-label={t("Повторить", "Redo")}><Redo2 size={17} /></button>
          <button type="button" onClick={toggleImmersive} className={tool} aria-label={t("Полноэкранный режим", "Full screen")}><Maximize size={17} /></button>
        </div>
      )}
      {immersive && (
        <button type="button" data-map-ui onClick={toggleImmersive} className="map-glass absolute right-3 grid h-11 w-11 place-items-center rounded-2xl" style={{ top: "calc(env(safe-area-inset-top, 0px) + 0.75rem)" }} aria-label={t("Выйти из полноэкранного режима", "Exit full screen")}><Minimize size={18} /></button>
      )}

      <div data-map-ui className="absolute bottom-0 left-3 right-3 flex items-end justify-between gap-3" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1rem)" }}>
        <span className="map-glass rounded-xl px-2.5 py-1.5 text-[11px] tabular-nums text-muted-foreground" data-testid="map-zoom">{Math.round(view.zoom * 100)}%</span>
        <button type="button" onClick={() => { const parent = selected ?? root; if (parent) addChild(parent); }} disabled={!root} className="inline-flex h-12 items-center gap-2 rounded-2xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-xl transition-transform active:scale-95 disabled:opacity-40" data-testid="map-add">
          <Plus size={18} />{t("Ветка", "Branch")}
        </button>
        <div className="map-glass flex flex-col rounded-2xl p-1">
          <button type="button" onClick={() => zoomBy(1.25)} className={tool} aria-label={t("Приблизить", "Zoom in")}><Plus size={17} /></button>
          <button type="button" onClick={() => zoomBy(0.8)} className={tool} aria-label={t("Отдалить", "Zoom out")}><Minus size={17} /></button>
          <button type="button" onClick={() => fit(true)} className={`${tool} text-primary`} aria-label={t("Центрировать карту", "Centre the map")}><Crosshair size={17} /></button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default MindMap;
