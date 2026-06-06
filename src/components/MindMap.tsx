import { useEffect, useRef, useState, useCallback } from "react";
import { ArrowLeft, Plus, Trash2, Edit3, Check, X, Brain } from "lucide-react";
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
}

const NODE_W = 140;
const NODE_H = 56;

const MindMap = ({ noteId, noteText, onBack }: MindMapProps) => {
  const { t } = useFinance();
  const [nodes, setNodes] = useState<Node[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const draggingRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  const fetchNodes = useCallback(async () => {
    const { data, error } = await supabase
      .from("mind_map_nodes")
      .select("*")
      .eq("note_id", noteId)
      .order("created_at", { ascending: true });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }
    if (!data || data.length === 0) {
      // create root node
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) { setLoading(false); return; }
      const title = (noteText || "Mind Map").split("\n")[0].slice(0, 60);
      const { data: inserted, error: insErr } = await supabase
        .from("mind_map_nodes")
        .insert({
          user_id: uid,
          note_id: noteId,
          parent_id: null,
          title,
          description: noteText,
          position_x: 0,
          position_y: 0,
          is_root: true,
        })
        .select()
        .single();
      if (insErr) { toast.error(insErr.message); setLoading(false); return; }
      setNodes([inserted as Node]);
    } else {
      setNodes(data as Node[]);
    }
    setLoading(false);
  }, [noteId, noteText]);

  useEffect(() => { fetchNodes(); }, [fetchNodes]);

  const addChild = async (parent: Node) => {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) return;
    const siblings = nodes.filter((n) => n.parent_id === parent.id).length;
    const angle = (siblings * 60 - 60) * (Math.PI / 180);
    const radius = 180;
    const px = parent.position_x + Math.cos(angle) * radius;
    const py = parent.position_y + Math.sin(angle) * radius + 80;
    const { data, error } = await supabase
      .from("mind_map_nodes")
      .insert({
        user_id: uid,
        note_id: noteId,
        parent_id: parent.id,
        title: t("Новая ветка", "New branch"),
        description: "",
        position_x: px,
        position_y: py,
        is_root: false,
      })
      .select()
      .single();
    if (error) { toast.error(error.message); return; }
    setNodes((prev) => [...prev, data as Node]);
  };

  const deleteNode = async (node: Node) => {
    if (node.is_root) { toast.error(t("Нельзя удалить корневой узел", "Can't delete root node")); return; }
    const { error } = await supabase.from("mind_map_nodes").delete().eq("id", node.id);
    if (error) { toast.error(error.message); return; }
    // also remove descendants from local state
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
    setNodes((prev) => prev.filter((n) => !toRemove.has(n.id)));
  };

  const saveTitle = async (id: string) => {
    const title = editText.trim() || t("Без названия", "Untitled");
    const { error } = await supabase.from("mind_map_nodes").update({ title }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, title } : n)));
    setEditingId(null);
    setEditText("");
  };

  const onPointerDown = (e: React.PointerEvent, node: Node) => {
    if (editingId === node.id) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    draggingRef.current = {
      id: node.id,
      offsetX: e.clientX - node.position_x,
      offsetY: e.clientY - node.position_y,
    };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = draggingRef.current;
    if (!d) return;
    const nx = e.clientX - d.offsetX;
    const ny = e.clientY - d.offsetY;
    setNodes((prev) => prev.map((n) => (n.id === d.id ? { ...n, position_x: nx, position_y: ny } : n)));
  };

  const onPointerUp = async (e: React.PointerEvent) => {
    const d = draggingRef.current;
    draggingRef.current = null;
    if (!d) return;
    const n = nodes.find((x) => x.id === d.id);
    if (!n) return;
    await supabase
      .from("mind_map_nodes")
      .update({ position_x: n.position_x, position_y: n.position_y })
      .eq("id", n.id);
  };

  // Center origin: compute canvas center for rendering offset
  const [center, setCenter] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const update = () => {
      if (canvasRef.current) {
        const r = canvasRef.current.getBoundingClientRect();
        setCenter({ x: r.width / 2, y: r.height / 2 });
      }
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      <div className="px-5 pt-12 pb-3 flex items-center justify-between border-b border-border">
        <button onClick={onBack} className="flex items-center gap-2 text-foreground">
          <ArrowLeft size={18} />
          <span className="text-sm font-medium">{t("К заметке", "To note")}</span>
        </button>
        <div className="flex items-center gap-2">
          <Brain size={18} className="text-primary" />
          <span className="text-sm font-bold">Mind Map</span>
        </div>
      </div>

      <div
        ref={canvasRef}
        className="relative flex-1 overflow-hidden touch-none"
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        style={{
          backgroundImage:
            "radial-gradient(circle, hsl(var(--border)) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-sm">
            {t("Загрузка...", "Loading...")}
          </div>
        )}

        {/* SVG lines */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          {nodes.map((n) => {
            if (!n.parent_id) return null;
            const p = nodes.find((x) => x.id === n.parent_id);
            if (!p) return null;
            return (
              <line
                key={`l-${n.id}`}
                x1={center.x + p.position_x}
                y1={center.y + p.position_y}
                x2={center.x + n.position_x}
                y2={center.y + n.position_y}
                stroke="hsl(var(--primary))"
                strokeWidth={2}
                strokeOpacity={0.5}
              />
            );
          })}
        </svg>

        {/* Nodes */}
        {nodes.map((node) => {
          const left = center.x + node.position_x - NODE_W / 2;
          const top = center.y + node.position_y - NODE_H / 2;
          const isEditing = editingId === node.id;
          return (
            <div
              key={node.id}
              className={`absolute rounded-2xl shadow-lg border select-none ${
                node.is_root
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-card-foreground border-border"
              }`}
              style={{ left, top, width: NODE_W, minHeight: NODE_H }}
            >
              <div
                onPointerDown={(e) => onPointerDown(e, node)}
                className="px-3 py-2 cursor-grab active:cursor-grabbing"
              >
                {isEditing ? (
                  <input
                    autoFocus
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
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
                    <button
                      onClick={() => saveTitle(node.id)}
                      className="p-1 rounded-md bg-primary/20 hover:bg-primary/30"
                      title={t("Сохранить", "Save")}
                    >
                      <Check size={12} />
                    </button>
                    <button
                      onClick={() => { setEditingId(null); setEditText(""); }}
                      className="p-1 rounded-md bg-secondary hover:bg-secondary/70"
                      title={t("Отмена", "Cancel")}
                    >
                      <X size={12} />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => addChild(node)}
                      className="p-1 rounded-md bg-primary/20 hover:bg-primary/30"
                      title={t("Добавить ветку", "Add branch")}
                    >
                      <Plus size={12} />
                    </button>
                    <button
                      onClick={() => { setEditingId(node.id); setEditText(node.title); }}
                      className="p-1 rounded-md bg-secondary hover:bg-secondary/70"
                      title={t("Переименовать", "Rename")}
                    >
                      <Edit3 size={12} />
                    </button>
                    {!node.is_root && (
                      <button
                        onClick={() => deleteNode(node)}
                        className="p-1 rounded-md bg-destructive/20 hover:bg-destructive/30 text-destructive"
                        title={t("Удалить", "Delete")}
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MindMap;
