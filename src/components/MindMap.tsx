import { useEffect, useRef, useState, useCallback } from "react";
import { ArrowLeft, Plus, Trash2, Edit3, Check, X, Brain, Crosshair, ZoomIn, ZoomOut, Save, Palette } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFinance } from "@/contexts/FinanceContext";
import { toast } from "sonner";

interface MindMapProps {
  noteId: string;
  noteText: string;
  onBack: () => void;
}

interface Node {
  id: string;
  user_id: string;
  note_id: string | null;
  parent_id: string | null;
  title: string;
  description: string;
  position_x: number;
  position_y: number;
  is_root: boolean;
  color: string;
  view_zoom?: number;
  view_offset_x?: number;
  view_offset_y?: number;
}

const NODE_W = 150;
const NODE_H = 64;
const MIN_ZOOM = 0.3;
const MAX_ZOOM = 2.5;

type ColorKey = "green" | "blue" | "red" | "yellow" | "purple" | "orange" | "gray";
const COLOR_PALETTE: { key: ColorKey; hue: number; sat: number; light: number; labelRu: string; labelEn: string; hint: string }[] = [
  { key: "green", hue: 142, sat: 71, light: 45, labelRu: "Зеленый", labelEn: "Green", hint: "развитие" },
  { key: "blue", hue: 217, sat: 91, light: 60, labelRu: "Синий", labelEn: "Blue", hint: "работа" },
  { key: "red", hue: 0, sat: 84, light: 60, labelRu: "Красный", labelEn: "Red", hint: "срочно" },
  { key: "yellow", hue: 45, sat: 93, light: 55, labelRu: "Желтый", labelEn: "Yellow", hint: "идеи" },
  { key: "purple", hue: 271, sat: 76, light: 60, labelRu: "Фиолетовый", labelEn: "Purple", hint: "финансы" },
  { key: "orange", hue: 25, sat: 95, light: 55, labelRu: "Оранжевый", labelEn: "Orange", hint: "личное" },
  { key: "gray", hue: 220, sat: 9, light: 55, labelRu: "Серый", labelEn: "Gray", hint: "прочее" },
];
const colorHsl = (key: string, alpha = 1) => {
  const c = COLOR_PALETTE.find((p) => p.key === key) || COLOR_PALETTE[0];
  return `hsla(${c.hue}, ${c.sat}%, ${c.light}%, ${alpha})`;
};

const MindMap = ({ noteId, noteText, onBack }: MindMapProps) => {
  const { t } = useFinance();
  const [nodes, setNodes] = useState<Node[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const draggingNodeRef = useRef<{ id: string; startClientX: number; startClientY: number; startX: number; startY: number } | null>(null);
  const panningRef = useRef<{ startClientX: number; startClientY: number; startPanX: number; startPanY: number } | null>(null);
  const pinchRef = useRef<{ startDist: number; startZoom: number; centerX: number; centerY: number; startPanX: number; startPanY: number } | null>(null);
  const activePointers = useRef<Map<number, { x: number; y: number }>>(new Map());

  const canvasRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const fetchNodes = useCallback(async () => {
    const { data, error } = await supabase
      .from("mind_map_nodes")
      .select("*")
      .eq("note_id", noteId)
      .order("created_at", { ascending: true });
    if (error) { toast.error(error.message); setLoading(false); return; }
    if (!data || data.length === 0) {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) { setLoading(false); return; }
      const title = (noteText || "Mind Map").split("\n")[0].slice(0, 60);
      const { data: inserted, error: insErr } = await supabase
        .from("mind_map_nodes")
        .insert({
          user_id: uid, note_id: noteId, parent_id: null,
          title, description: noteText,
          position_x: 0, position_y: 0, is_root: true,
        })
        .select().single();
      if (insErr) { toast.error(insErr.message); setLoading(false); return; }
      setNodes([inserted as Node]);
    } else {
      setNodes(data as Node[]);
      const root = (data as Node[]).find((n) => n.is_root);
      if (root) {
        if (root.view_zoom) setZoom(root.view_zoom);
        if (root.view_offset_x !== undefined || root.view_offset_y !== undefined) {
          setPan({ x: root.view_offset_x ?? 0, y: root.view_offset_y ?? 0 });
        }
      }
    }
    setLoading(false);
  }, [noteId, noteText]);

  useEffect(() => { fetchNodes(); }, [fetchNodes]);

  useEffect(() => {
    const update = () => {
      if (canvasRef.current) {
        const r = canvasRef.current.getBoundingClientRect();
        setSize({ w: r.width, h: r.height });
      }
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const addChild = async (parent: Node) => {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) return;
    const siblings = nodes.filter((n) => n.parent_id === parent.id).length;
    const angle = (siblings * 50 - 45) * (Math.PI / 180);
    const radius = 200;
    const px = parent.position_x + Math.cos(angle) * radius;
    const py = parent.position_y + Math.sin(angle) * radius + 60;
    const { data, error } = await supabase
      .from("mind_map_nodes")
      .insert({
        user_id: uid, note_id: noteId, parent_id: parent.id,
        title: t("Новая ветка", "New branch"), description: "",
        position_x: px, position_y: py, is_root: false,
        color: parent.color || "green",
      }).select().single();
    if (error) { toast.error(error.message); return; }
    setNodes((prev) => [...prev, data as Node]);
  };

  const deleteNode = async (node: Node) => {
    if (node.is_root) { toast.error(t("Нельзя удалить корневой узел", "Can't delete root node")); return; }
    const toRemove = new Set<string>([node.id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of nodes) {
        if (n.parent_id && toRemove.has(n.parent_id) && !toRemove.has(n.id)) {
          toRemove.add(n.id); changed = true;
        }
      }
    }
    const ids = Array.from(toRemove);
    const { error } = await supabase.from("mind_map_nodes").delete().in("id", ids);
    if (error) { toast.error(error.message); return; }
    setNodes((prev) => prev.filter((n) => !toRemove.has(n.id)));
  };

  const saveTitle = async (id: string) => {
    const title = editText.trim() || t("Без названия", "Untitled");
    const { error } = await supabase.from("mind_map_nodes").update({ title }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, title } : n)));
    setEditingId(null); setEditText("");
  };

  const setNodeColor = async (id: string, color: ColorKey) => {
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, color } : n)));
    const { error } = await supabase.from("mind_map_nodes").update({ color }).eq("id", id);
    if (error) toast.error(error.message);
  };

  const [colorPickerId, setColorPickerId] = useState<string | null>(null);

  // Node drag
  const onNodePointerDown = (e: React.PointerEvent, node: Node) => {
    if (editingId === node.id) return;
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    draggingNodeRef.current = {
      id: node.id,
      startClientX: e.clientX, startClientY: e.clientY,
      startX: node.position_x, startY: node.position_y,
    };
  };

  const onNodePointerMove = (e: React.PointerEvent) => {
    const d = draggingNodeRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startClientX) / zoom;
    const dy = (e.clientY - d.startClientY) / zoom;
    setNodes((prev) => prev.map((n) => (n.id === d.id ? { ...n, position_x: d.startX + dx, position_y: d.startY + dy } : n)));
  };

  const onNodePointerUp = async (e: React.PointerEvent) => {
    const d = draggingNodeRef.current;
    draggingNodeRef.current = null;
    if (!d) return;
    const n = nodes.find((x) => x.id === d.id);
    if (!n) return;
    await supabase.from("mind_map_nodes")
      .update({ position_x: n.position_x, position_y: n.position_y })
      .eq("id", n.id);
  };

  // Canvas pan + pinch
  const onCanvasPointerDown = (e: React.PointerEvent) => {
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.current.size === 1) {
      panningRef.current = {
        startClientX: e.clientX, startClientY: e.clientY,
        startPanX: pan.x, startPanY: pan.y,
      };
    } else if (activePointers.current.size === 2) {
      panningRef.current = null;
      const pts = Array.from(activePointers.current.values());
      const dx = pts[0].x - pts[1].x;
      const dy = pts[0].y - pts[1].y;
      pinchRef.current = {
        startDist: Math.hypot(dx, dy),
        startZoom: zoom,
        centerX: (pts[0].x + pts[1].x) / 2,
        centerY: (pts[0].y + pts[1].y) / 2,
        startPanX: pan.x, startPanY: pan.y,
      };
    }
  };

  const onCanvasPointerMove = (e: React.PointerEvent) => {
    if (!activePointers.current.has(e.pointerId)) return;
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pinchRef.current && activePointers.current.size >= 2) {
      const pts = Array.from(activePointers.current.values());
      const dx = pts[0].x - pts[1].x;
      const dy = pts[0].y - pts[1].y;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pinchRef.current.startDist;
      let newZoom = pinchRef.current.startZoom * ratio;
      newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom));
      // keep pinch center stable
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = pinchRef.current.centerX - rect.left;
      const cy = pinchRef.current.centerY - rect.top;
      const scaleDelta = newZoom / pinchRef.current.startZoom;
      const newPanX = cx - (cx - pinchRef.current.startPanX) * scaleDelta;
      const newPanY = cy - (cy - pinchRef.current.startPanY) * scaleDelta;
      setZoom(newZoom);
      setPan({ x: newPanX, y: newPanY });
      return;
    }

    if (panningRef.current) {
      const p = panningRef.current;
      setPan({ x: p.startPanX + (e.clientX - p.startClientX), y: p.startPanY + (e.clientY - p.startClientY) });
    }
  };

  const onCanvasPointerUp = (e: React.PointerEvent) => {
    activePointers.current.delete(e.pointerId);
    if (activePointers.current.size < 2) pinchRef.current = null;
    if (activePointers.current.size === 0) panningRef.current = null;
  };

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const delta = -e.deltaY * 0.0015;
    let newZoom = zoom * (1 + delta);
    newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom));
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    const scaleDelta = newZoom / zoom;
    setPan({ x: cx - (cx - pan.x) * scaleDelta, y: cy - (cy - pan.y) * scaleDelta });
    setZoom(newZoom);
  };

  const centerMap = () => {
    if (nodes.length === 0 || !size.w) return;
    const xs = nodes.map((n) => n.position_x);
    const ys = nodes.map((n) => n.position_y);
    const minX = Math.min(...xs) - NODE_W;
    const maxX = Math.max(...xs) + NODE_W;
    const minY = Math.min(...ys) - NODE_H;
    const maxY = Math.max(...ys) + NODE_H;
    const w = maxX - minX;
    const h = maxY - minY;
    const padding = 40;
    const zx = (size.w - padding * 2) / w;
    const zy = (size.h - padding * 2) / h;
    const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.min(zx, zy, 1)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setZoom(newZoom);
    setPan({ x: size.w / 2 - cx * newZoom, y: size.h / 2 - cy * newZoom });
  };

  const zoomBy = (factor: number) => {
    let newZoom = zoom * factor;
    newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom));
    const cx = size.w / 2, cy = size.h / 2;
    const scaleDelta = newZoom / zoom;
    setPan({ x: cx - (cx - pan.x) * scaleDelta, y: cy - (cy - pan.y) * scaleDelta });
    setZoom(newZoom);
  };

  const saveViewport = async () => {
    const root = nodes.find((n) => n.is_root);
    if (!root) return;
    const { error } = await supabase.from("mind_map_nodes")
      .update({ view_zoom: zoom, view_offset_x: pan.x, view_offset_y: pan.y })
      .eq("id", root.id);
    if (error) { toast.error(error.message); return; }
    toast.success(t("Карта сохранена", "Map saved"));
  };

  // initial center once nodes & size ready
  const centeredOnce = useRef(false);
  useEffect(() => {
    if (centeredOnce.current) return;
    if (!loading && nodes.length > 0 && size.w > 0) {
      centeredOnce.current = true;
      const root = nodes.find((n) => n.is_root);
      if (!root || (root.view_offset_x === 0 && root.view_offset_y === 0 && (root.view_zoom ?? 1) === 1)) {
        // default: center root on screen
        setPan({ x: size.w / 2, y: size.h / 2 });
      }
    }
  }, [loading, nodes, size]);

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      <div className="px-4 pt-12 pb-3 flex items-center justify-between border-b border-border">
        <button onClick={onBack} className="flex items-center gap-2 text-foreground">
          <ArrowLeft size={18} />
          <span className="text-sm font-medium">{t("Назад", "Back")}</span>
        </button>
        <div className="flex items-center gap-2">
          <Brain size={18} className="text-primary" />
          <span className="text-sm font-bold">Mind Map</span>
        </div>
        <button onClick={saveViewport} className="flex items-center gap-1 text-primary text-sm font-semibold">
          <Save size={16} />
          {t("Сохранить", "Save")}
        </button>
      </div>

      <div
        ref={canvasRef}
        className="relative flex-1 overflow-hidden touch-none select-none"
        onPointerDown={onCanvasPointerDown}
        onPointerMove={(e) => { onCanvasPointerMove(e); onNodePointerMove(e); }}
        onPointerUp={(e) => { onCanvasPointerUp(e); onNodePointerUp(e); }}
        onPointerCancel={(e) => { onCanvasPointerUp(e); onNodePointerUp(e); }}
        onWheel={onWheel}
        style={{
          backgroundImage: "radial-gradient(circle, hsl(var(--border)) 1px, transparent 1px)",
          backgroundSize: `${24 * zoom}px ${24 * zoom}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
          cursor: panningRef.current ? "grabbing" : "grab",
        }}
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
            {t("Загрузка...", "Loading...")}
          </div>
        )}

        <div
          className="absolute top-0 left-0"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "0 0",
            willChange: "transform",
          }}
        >
          <svg
            className="absolute pointer-events-none overflow-visible"
            style={{ left: -5000, top: -5000, width: 10000, height: 10000 }}
          >
            {nodes.map((n) => {
              if (!n.parent_id) return null;
              const p = nodes.find((x) => x.id === n.parent_id);
              if (!p) return null;
              return (
                <line
                  key={`l-${n.id}`}
                  x1={5000 + p.position_x} y1={5000 + p.position_y}
                  x2={5000 + n.position_x} y2={5000 + n.position_y}
                  stroke={colorHsl(n.color || "green", 0.7)} strokeWidth={2.5}
                />
              );
            })}
          </svg>

          {nodes.map((node) => {
            const left = node.position_x - NODE_W / 2;
            const top = node.position_y - NODE_H / 2;
            const isEditing = editingId === node.id;
            const nodeColor = node.color || "green";
            const bg = colorHsl(nodeColor, node.is_root ? 1 : 0.18);
            const border = colorHsl(nodeColor, node.is_root ? 1 : 0.8);
            return (
              <div
                key={node.id}
                className="absolute rounded-2xl shadow-lg border-2"
                style={{
                  left, top, width: NODE_W, minHeight: NODE_H,
                  backgroundColor: bg,
                  borderColor: border,
                  color: node.is_root ? "#fff" : "hsl(var(--foreground))",
                }}
              >
                <div
                  onPointerDown={(e) => onNodePointerDown(e, node)}
                  className="px-3 py-2 cursor-grab active:cursor-grabbing touch-none"
                >
                  {isEditing ? (
                    <input
                      autoFocus
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      onPointerDown={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") saveTitle(node.id);
                        if (e.key === "Escape") { setEditingId(null); setEditText(""); }
                      }}
                      className="w-full bg-transparent outline-none text-xs font-semibold"
                    />
                  ) : (
                    <p className="text-xs font-semibold leading-tight break-words text-center">
                      {node.title}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-center gap-1 px-2 pb-1.5">
                  {isEditing ? (
                    <>
                      <button onClick={() => saveTitle(node.id)} className="p-1 rounded-md bg-primary/20 hover:bg-primary/30">
                        <Check size={12} />
                      </button>
                      <button onClick={() => { setEditingId(null); setEditText(""); }} className="p-1 rounded-md bg-secondary hover:bg-secondary/70">
                        <X size={12} />
                      </button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => addChild(node)} className="p-1 rounded-md bg-black/20 hover:bg-black/30" title={t("Добавить ветку", "Add branch")}>
                        <Plus size={12} />
                      </button>
                      <button onClick={() => { setEditingId(node.id); setEditText(node.title); }} className="p-1 rounded-md bg-black/20 hover:bg-black/30" title={t("Переименовать", "Rename")}>
                        <Edit3 size={12} />
                      </button>
                      <button onClick={() => setColorPickerId(colorPickerId === node.id ? null : node.id)} className="p-1 rounded-md bg-black/20 hover:bg-black/30" title={t("Цвет", "Color")}>
                        <Palette size={12} />
                      </button>
                      {!node.is_root && (
                        <button onClick={() => deleteNode(node)} className="p-1 rounded-md bg-destructive/30 hover:bg-destructive/40" title={t("Удалить", "Delete")}>
                          <Trash2 size={12} />
                        </button>
                      )}
                    </>
                  )}
                </div>
                {colorPickerId === node.id && (
                  <div
                    className="absolute left-1/2 -translate-x-1/2 mt-1 z-10 p-2 rounded-xl border bg-card shadow-xl flex flex-wrap gap-1.5"
                    style={{ top: "100%", width: NODE_W + 20, borderColor: "hsl(var(--border))" }}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    {COLOR_PALETTE.map((c) => (
                      <button
                        key={c.key}
                        onClick={() => { setNodeColor(node.id, c.key); setColorPickerId(null); }}
                        title={`${t(c.labelRu, c.labelEn)} — ${c.hint}`}
                        className="w-6 h-6 rounded-full border-2 transition-transform hover:scale-110"
                        style={{
                          backgroundColor: colorHsl(c.key, 1),
                          borderColor: nodeColor === c.key ? "hsl(var(--foreground))" : "transparent",
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Floating controls */}
        <div className="absolute bottom-4 right-4 flex flex-col gap-2">
          <button onClick={() => zoomBy(1.2)} className="w-10 h-10 rounded-full bg-card border border-border shadow-lg flex items-center justify-center text-foreground hover:bg-secondary">
            <ZoomIn size={16} />
          </button>
          <button onClick={() => zoomBy(1 / 1.2)} className="w-10 h-10 rounded-full bg-card border border-border shadow-lg flex items-center justify-center text-foreground hover:bg-secondary">
            <ZoomOut size={16} />
          </button>
          <button onClick={centerMap} className="w-10 h-10 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center" title={t("Центрировать", "Center")}>
            <Crosshair size={16} />
          </button>
        </div>

        <div className="absolute bottom-4 left-4 px-2 py-1 rounded-md bg-card/80 border border-border text-[10px] text-muted-foreground">
          {Math.round(zoom * 100)}%
        </div>
      </div>
    </div>
  );
};

export default MindMap;
