// Pure geometry and tree rules of a mind map.
export interface MapNode {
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
  collapsed: boolean;
  view_zoom?: number;
  view_offset_x?: number;
  view_offset_y?: number;
}

export interface TemplateBranch { title: string; children?: string[] }

export const BRANCH_COLORS = ["green", "blue", "purple", "orange", "yellow", "red", "gray"] as const;

type Linked = Pick<MapNode, "id" | "parent_id">;

/** The node itself and everything below it, parents before children. */
export function subtreeIds(nodes: Linked[], id: string): string[] {
  const result = [id];
  for (let index = 0; index < result.length; index += 1) {
    for (const node of nodes) if (node.parent_id === result[index] && !result.includes(node.id)) result.push(node.id);
  }
  return result;
}

/** Nodes that are not drawn because an ancestor is collapsed. */
export function hiddenIds(nodes: (Linked & { collapsed: boolean })[]): Set<string> {
  const hidden = new Set<string>();
  for (const node of nodes) {
    if (!node.collapsed) continue;
    for (const id of subtreeIds(nodes, node.id).slice(1)) hidden.add(id);
  }
  return hidden;
}

export function childCount(nodes: Linked[], id: string) {
  return nodes.filter((node) => node.parent_id === id).length;
}

/** Where a new child goes: fanned out on the side facing away from the grandparent. */
export function nextChildPosition(parent: Pick<MapNode, "position_x" | "position_y">, grandparent: Pick<MapNode, "position_x" | "position_y"> | null, siblings: number, radius = 200) {
  if (!grandparent) {
    const angle = -Math.PI / 2 + siblings * (Math.PI / 4);
    return { x: parent.position_x + Math.cos(angle) * 280, y: parent.position_y + Math.sin(angle) * 280 };
  }
  const base = Math.atan2(parent.position_y - grandparent.position_y, parent.position_x - grandparent.position_x);
  const step = Math.ceil(siblings / 2) * (Math.PI / 5) * (siblings % 2 === 1 ? 1 : -1);
  return { x: parent.position_x + Math.cos(base + step) * radius, y: parent.position_y + Math.sin(base + step) * radius };
}

export interface LaidOutBranch { title: string; x: number; y: number; color: string; children: { title: string; x: number; y: number }[] }

/** Spreads template branches evenly around the centre and their children around each branch. */
export function layoutTemplate(branches: TemplateBranch[], radius = 300, childRadius = 180): LaidOutBranch[] {
  const count = Math.max(1, branches.length);
  return branches.map((branch, index) => {
    const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    const children = branch.children ?? [];
    const spread = Math.min(Math.PI / 2, (Math.PI * 2) / count);
    return {
      title: branch.title, x, y, color: BRANCH_COLORS[index % BRANCH_COLORS.length],
      children: children.map((title, child) => {
        const offset = children.length === 1 ? 0 : (child / (children.length - 1) - 0.5) * spread;
        return { title, x: x + Math.cos(angle + offset) * childRadius, y: y + Math.sin(angle + offset) * childRadius };
      }),
    };
  });
}

export function normalizeBranches(structure: (TemplateBranch | string)[] | null | undefined): TemplateBranch[] {
  return (structure ?? []).map((item) => (typeof item === "string" ? { title: item } : item));
}

/** Smallest box around the given nodes, used to fit the map on screen. */
export function bounds(nodes: Pick<MapNode, "position_x" | "position_y">[], padX = 110, padY = 60) {
  if (!nodes.length) return null;
  const xs = nodes.map((node) => node.position_x);
  const ys = nodes.map((node) => node.position_y);
  return { minX: Math.min(...xs) - padX, maxX: Math.max(...xs) + padX, minY: Math.min(...ys) - padY, maxY: Math.max(...ys) + padY };
}

/** Curved connection between two node centres. */
export function linkPath(from: { x: number; y: number }, to: { x: number; y: number }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return `M ${from.x} ${from.y} C ${from.x + dx / 2} ${from.y}, ${to.x - dx / 2} ${to.y}, ${to.x} ${to.y}`;
  return `M ${from.x} ${from.y} C ${from.x} ${from.y + dy / 2}, ${to.x} ${to.y - dy / 2}, ${to.x} ${to.y}`;
}
