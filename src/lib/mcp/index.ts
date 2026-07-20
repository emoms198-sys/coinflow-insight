import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listTransactionsTool from "./tools/list-transactions";
import addTransactionTool from "./tools/add-transaction";
import listHabitsTool from "./tools/list-habits";
import markHabitDoneTool from "./tools/mark-habit-done";
import listDebtsTool from "./tools/list-debts";
import listGoalsTool from "./tools/list-goals";
import addDiaryEntryTool from "./tools/add-diary-entry";
import listDiaryEntriesTool from "./tools/list-diary-entries";

// Build the OAuth issuer from the project ref (Vite inlines this at build time
// so the entry stays import-safe). Never derive it from SUPABASE_URL — on
// Lovable Cloud that's a proxy host and mcp-js will reject the token.
const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "cube-mcp",
  title: "Cube",
  version: "0.1.0",
  instructions:
    "Инструменты Cube — персональной системы финансов, привычек, целей и дневника. " +
    "Все инструменты действуют от имени авторизованного пользователя Cube и подчиняются его RLS-политикам. " +
    "Данные и суммы храните в валюте пользователя как целые числа (без десятичных).",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [
    listTransactionsTool,
    addTransactionTool,
    listHabitsTool,
    markHabitDoneTool,
    listDebtsTool,
    listGoalsTool,
    addDiaryEntryTool,
    listDiaryEntriesTool,
  ],
});
