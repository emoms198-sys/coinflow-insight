import { supabase } from "@/integrations/supabase/client";
import { layoutTemplate, type TemplateBranch } from "./tree";

/** Creates the nodes of a new map for a diary entry: a centre, its branches and their children. */
export async function buildMindMap(entryId: string, rootTitle: string, branches: TemplateBranch[]): Promise<string | null> {
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id;
  if (!uid) return "not_signed_in";
  const rootId = crypto.randomUUID();
  const base = { user_id: uid, note_id: entryId, description: "", is_root: false };
  const rows: Record<string, unknown>[] = [{ ...base, id: rootId, parent_id: null, title: rootTitle, description: rootTitle, position_x: 0, position_y: 0, is_root: true, color: "green" }];
  for (const branch of layoutTemplate(branches)) {
    const branchId = crypto.randomUUID();
    rows.push({ ...base, id: branchId, parent_id: rootId, title: branch.title, position_x: branch.x, position_y: branch.y, color: branch.color });
    for (const child of branch.children) rows.push({ ...base, id: crypto.randomUUID(), parent_id: branchId, title: child.title, position_x: child.x, position_y: child.y, color: branch.color });
  }
  const { error } = await supabase.from("mind_map_nodes").insert(rows as never);
  return error ? error.message : null;
}
