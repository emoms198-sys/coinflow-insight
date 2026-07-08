// Shared: build a rich user context snapshot from Supabase for Cube AI.
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export function makeAdminClient(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}

const daysAgoISO = (d: number) => new Date(Date.now() - d * 86400_000).toISOString();

function habitCompletion30d(h: any) {
  const dates: string[] = Array.isArray(h.completed_dates) ? h.completed_dates : [];
  const cutoff = Date.now() - 30 * 86400_000;
  const recent = dates.filter((d) => new Date(d).getTime() >= cutoff);
  return { last30: recent.length, rate: Math.min(100, Math.round((recent.length / 30) * 100)) };
}

export async function buildUserContext(supabase: SupabaseClient, userId: string) {
  const [debtsR, goalsR, txR, habitsR, wordsR, diaryR, settingsR, lessonsR] = await Promise.all([
    supabase.from("debts").select("name,amount,total_amount,paid_amount,daily_payment,deadline,interest_rate").eq("user_id", userId),
    supabase.from("goals").select("name,target_amount,current_amount,daily_contribution,deadline,is_completed,category").eq("user_id", userId),
    supabase.from("transactions").select("type,category,amount,description,created_at").eq("user_id", userId).gte("created_at", daysAgoISO(30)).order("created_at", { ascending: false }).limit(200),
    supabase.from("habits").select("name,category,schedule_type,completed_dates,created_at").eq("user_id", userId),
    supabase.from("words").select("word,translation,level,mastered").eq("user_id", userId),
    supabase.from("diary_entries").select("content,mood,entry_type,completed,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(15),
    supabase.from("user_settings").select("created_at,timezone").eq("user_id", userId).maybeSingle(),
    supabase.from("english_daily_lessons").select("day_number,level,lesson_type,title,topic,completed,completed_at").eq("user_id", userId).order("day_number"),
  ]);

  const debts = debtsR.data ?? [];
  const goals = goalsR.data ?? [];
  const txs = txR.data ?? [];
  const habits = (habitsR.data ?? []).map((h: any) => ({ ...h, ...habitCompletion30d(h) }));
  const words = wordsR.data ?? [];
  const diary = diaryR.data ?? [];

  const income30 = txs.filter((t: any) => t.type === "income").reduce((s: number, t: any) => s + Number(t.amount || 0), 0);
  const expense30 = txs.filter((t: any) => t.type === "expense").reduce((s: number, t: any) => s + Number(t.amount || 0), 0);

  const expenseByCat: Record<string, number> = {};
  for (const t of txs) if (t.type === "expense") expenseByCat[t.category] = (expenseByCat[t.category] || 0) + Number(t.amount || 0);
  const topCategories = Object.entries(expenseByCat).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const totalDebt = debts.reduce((s: number, d: any) => s + Math.max(0, Number(d.total_amount || d.amount || 0) - Number(d.paid_amount || 0)), 0);
  const totalDailyDebtPayment = debts.reduce((s: number, d: any) => s + Number(d.daily_payment || 0), 0);

  const masteredWords = words.filter((w: any) => w.mastered).length;
  const activeWords = words.length - masteredWords;

  const daysSinceStart = settingsR.data?.created_at
    ? Math.floor((Date.now() - new Date(settingsR.data.created_at).getTime()) / 86400_000)
    : 0;

  return {
    daysSinceStart,
    timezone: settingsR.data?.timezone ?? "UTC",
    finance: {
      income30, expense30, net30: income30 - expense30,
      topExpenseCategories: topCategories,
      totalDebt, totalDailyDebtPayment,
      debts, goals,
      recentTx: txs.slice(0, 20),
    },
    habits: {
      total: habits.length,
      items: habits.map((h: any) => ({ name: h.name, category: h.category, rate: h.rate, last30: h.last30 })),
    },
    english: {
      total: words.length, mastered: masteredWords, active: activeWords,
      recent: words.slice(-15),
      plan: (lessonsR.data ?? []),
    },
    diary: {
      recent: diary,
      moodCounts: diary.reduce((acc: Record<string, number>, e: any) => {
        if (e.mood) acc[e.mood] = (acc[e.mood] || 0) + 1;
        return acc;
      }, {}),
    },
  };
}

export function contextToPromptBlock(ctx: any): string {
  const f = ctx.finance;
  const h = ctx.habits;
  const e = ctx.english;
  const d = ctx.diary;
  return [
    `=== КОНТЕКСТ ПОЛЬЗОВАТЕЛЯ (дней в приложении: ${ctx.daysSinceStart}) ===`,
    "",
    "ФИНАНСЫ (за 30 дней):",
    `  Доходы: ${f.income30}, Расходы: ${f.expense30}, Баланс: ${f.net30}`,
    `  Общий долг: ${f.totalDebt}, Ежедневный минимум по долгам: ${f.totalDailyDebtPayment}`,
    `  Топ категорий расходов: ${f.topExpenseCategories.map(([c, s]: any) => `${c}=${s}`).join(", ") || "—"}`,
    `  Долги (${f.debts.length}): ${f.debts.map((x: any) => `${x.name}: остаток ${Number(x.total_amount || x.amount) - Number(x.paid_amount || 0)}, срок ${x.deadline}, /день ${x.daily_payment}`).join("; ") || "—"}`,
    `  Цели (${f.goals.length}): ${f.goals.map((x: any) => `${x.name}: ${x.current_amount}/${x.target_amount}, срок ${x.deadline}`).join("; ") || "—"}`,
    "",
    `ПРИВЫЧКИ (${h.total}):`,
    h.items.map((x: any) => `  - ${x.name} [${x.category || "-"}]: ${x.rate}% за 30 дн (${x.last30} выполнений)`).join("\n") || "  — нет привычек",
    "",
    `АНГЛИЙСКИЙ: всего ${e.total} слов, выучено ${e.mastered}, в работе ${e.active}`,
    (() => {
      const plan = e.plan || [];
      if (!plan.length) return "  План 30 дней: не создан";
      const done = plan.filter((l: any) => l.completed).length;
      const today = plan.find((l: any) => !l.completed);
      const lastDone = plan.filter((l: any) => l.completed).slice(-1)[0];
      const daysSinceLast = lastDone?.completed_at
        ? Math.floor((Date.now() - new Date(lastDone.completed_at).getTime()) / 86400_000)
        : null;
      return [
        `  План 30 дней: уровень ${plan[0]?.level}, выполнено ${done}/${plan.length}`,
        today ? `  Сегодня день ${today.day_number}: ${today.title} [${today.lesson_type}]` : "  План завершён 🎉",
        daysSinceLast !== null ? `  Дней с последнего урока: ${daysSinceLast}` : "",
      ].filter(Boolean).join("\n");
    })(),
    "",
    `ДНЕВНИК (последние ${d.recent.length}):`,
    d.recent.slice(0, 5).map((x: any) => `  [${x.entry_type}${x.mood ? "/" + x.mood : ""}] ${String(x.content).slice(0, 120)}`).join("\n") || "  — пусто",
    "=== КОНЕЦ КОНТЕКСТА ===",
  ].join("\n");
}

export async function callClaude(opts: {
  model?: string;
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
  maxTokens?: number;
  temperature?: number;
}) {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new Error("ANTHROPIC_API_KEY не настроен");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: opts.model ?? "claude-haiku-4-5",
      max_tokens: opts.maxTokens ?? 1024,
      temperature: opts.temperature ?? 0.7,
      system: opts.system,
      messages: opts.messages,
    }),
  });
  if (!r.ok) {
    const t = await r.text();
    throw new Error(`Anthropic ${r.status}: ${t}`);
  }
  const data = await r.json();
  const text = data?.content?.find((c: any) => c.type === "text")?.text || data?.content?.[0]?.text || "";
  return text as string;
}
