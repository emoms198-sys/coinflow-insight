// The single list of everything Cube AI can do. To connect a new Cube feature, add its tools here.
import type { Tool } from "../registry.ts";
import { financeTools } from "./finance.ts";
import { habitTools } from "./habits.ts";
import { diaryTools } from "./diary.ts";
import { otherTools } from "./other.ts";

export const TOOLS: Tool[] = [...financeTools, ...habitTools, ...diaryTools, ...otherTools];
export const TOOL_BY_NAME = new Map(TOOLS.map((tool) => [tool.name, tool]));
