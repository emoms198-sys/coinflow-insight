import { describe, expect, it } from "vitest";
import { History } from "./history";
import { bounds, hiddenIds, layoutTemplate, linkPath, nextChildPosition, subtreeIds } from "./tree";

const nodes = [
  { id: "root", parent_id: null, collapsed: false },
  { id: "a", parent_id: "root", collapsed: true },
  { id: "a1", parent_id: "a", collapsed: false },
  { id: "a2", parent_id: "a1", collapsed: false },
  { id: "b", parent_id: "root", collapsed: false },
];

describe("mind map tree", () => {
  it("lists a branch with everything below it, parents first", () => {
    expect(subtreeIds(nodes, "a")).toEqual(["a", "a1", "a2"]);
    expect(subtreeIds(nodes, "b")).toEqual(["b"]);
  });

  it("hides every descendant of a collapsed branch but not the branch itself", () => {
    expect([...hiddenIds(nodes)].sort()).toEqual(["a1", "a2"]);
    expect(hiddenIds(nodes.map((node) => ({ ...node, collapsed: false }))).size).toBe(0);
  });

  it("places a new child away from the grandparent", () => {
    const position = nextChildPosition({ position_x: 200, position_y: 0 }, { position_x: 0, position_y: 0 }, 0, 200);
    expect(Math.round(position.x)).toBe(400);
    expect(Math.round(position.y)).toBe(0);
    const second = nextChildPosition({ position_x: 200, position_y: 0 }, { position_x: 0, position_y: 0 }, 1, 200);
    expect(second.x).toBeGreaterThan(200);
    expect(second.y).not.toBe(0);
  });

  it("spreads template branches at equal distance around the centre", () => {
    const layout = layoutTemplate([{ title: "A", children: ["a1", "a2"] }, { title: "B" }, { title: "C" }, { title: "D" }], 300);
    expect(layout).toHaveLength(4);
    for (const branch of layout) expect(Math.round(Math.hypot(branch.x, branch.y))).toBe(300);
    expect(layout[0].children).toHaveLength(2);
    expect(new Set(layout.map((branch) => branch.color)).size).toBe(4);
  });

  it("measures the box around nodes and draws a curve between two centres", () => {
    expect(bounds([{ position_x: 0, position_y: 0 }, { position_x: 100, position_y: -50 }], 10, 5)).toEqual({ minX: -10, maxX: 110, minY: -55, maxY: 5 });
    expect(bounds([])).toBeNull();
    expect(linkPath({ x: 0, y: 0 }, { x: 100, y: 20 })).toBe("M 0 0 C 50 0, 50 20, 100 20");
  });
});

describe("mind map history", () => {
  it("undoes and redoes actions in order and drops redo after a new action", async () => {
    const history = new History();
    let value = 0;
    const add = (amount: number) => { value += amount; history.push({ undo: () => { value -= amount; }, redo: () => { value += amount; } }); };
    add(1); add(10);
    expect(await history.undo()).toBe(true);
    expect(value).toBe(1);
    expect(await history.redo()).toBe(true);
    expect(value).toBe(11);
    await history.undo();
    add(100);
    expect(history.canRedo).toBe(false);
    expect(value).toBe(101);
    await history.undo(); await history.undo();
    expect(value).toBe(0);
    expect(await history.undo()).toBe(false);
  });

  it("keeps the order of steps when undo is tapped twice before the first one finishes", async () => {
    const history = new History();
    const log: string[] = [];
    const slow = (name: string, ms: number) => () => new Promise<void>((resolve) => setTimeout(() => { log.push(name); resolve(); }, ms));
    history.push({ undo: slow("undo add", 1), redo: slow("redo add", 1) });
    history.push({ undo: slow("undo rename", 20), redo: slow("redo rename", 1) });
    await Promise.all([history.undo(), history.undo()]);
    expect(log).toEqual(["undo rename", "undo add"]);
    await history.redo();
    expect(log[2]).toBe("redo add");
  });
});
