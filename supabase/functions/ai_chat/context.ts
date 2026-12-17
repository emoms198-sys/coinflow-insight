/** Read-only snapshot of one user's Cube records for an explicitly requested analysis. No writes, no model calls. */
// deno-lint-ignore-file no-explicit-any
type Db = { from: (table: string) => any };
const fail = () => { throw new Error("context"); };
const num = (v: unknown) => Math.round(Number(v) || 0);
const cut = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export const isoInZone = (d: Date, tz: string) => {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d); }
  catch { return d.toISOString().slice(0, 10); }
};
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);

export interface Snapshot {
  timezone: string; startedAt: string | null;
  transactions: any[]; txTruncated: boolean;
  debts: any[]; goals: any[]; sharedDebts: any[]; habits: any[]; words: any[]; lessons: any[];
  diaryRecent: any[]; diaryCounts: { notes: number; tasksOpen: number; tasksDone: number };
  mapNodes: any[]; userId: string;
}

async function pages(build: (from: number, to: number) => Promise<{ data: any[] | null; error: unknown }>, max: number) {
  const rows: any[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) fail();
    rows.push(...(data ?? []));
    if ((data ?? []).length < 1000) return { rows, truncated: false };
  }
  return { rows, truncated: true };
}

/** Every query is filtered by the caller id taken from the verified session, never from the request body. */
export async function loadSnapshot(db: Db, userId: string, now = new Date()): Promise<Snapshot> {
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1) - 86400_000).toISOString();
  const count = async (apply: (q: any) => any) => {
    const { count: n, error } = await apply(db.from("diary_entries").select("id", { count: "exact", head: true }).eq("user_id", userId));
    if (error) fail();
    return n ?? 0;
  };
  const [tx, words, debts, goals, shared, habits, lessons, diary, nodes, profile, settings, notes, tasksOpen, tasksDone] = await Promise.all([
    pages((a, b) => db.from("transactions").select("type,category,amount,currency,description,created_at").eq("user_id", userId).gte("created_at", since).order("created_at", { ascending: false }).order("id").range(a, b), 3000),
    pages((a, b) => db.from("words").select("level,mastered").eq("user_id", userId).order("id").range(a, b), 5000),
    db.from("debts").select("name,amount,total_amount,paid_amount,daily_payment,deadline,interest_rate").eq("user_id", userId).limit(200),
    db.from("goals").select("name,target_amount,current_amount,daily_contribution,deadline,is_completed,category").eq("user_id", userId).limit(200),
    db.from("shared_debts").select("creditor_user_id,amount,paid_amount,description,deadline,status").or(`creditor_user_id.eq.${userId},debtor_user_id.eq.${userId}`).limit(100),
    db.from("habits").select("name,category,schedule_type,weekdays,month_days,show_date,completed_dates,time,created_at").eq("user_id", userId).limit(300),
    db.from("english_daily_lessons").select("day_number,level,title,completed,completed_at").eq("user_id", userId).order("day_number").limit(400),
    db.from("diary_entries").select("content,mood,entry_type,completed,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(12),
    db.from("mind_map_nodes").select("id,parent_id,title,is_root").eq("user_id", userId).limit(1000),
    db.from("profiles").select("timezone").eq("id", userId).maybeSingle(),
    db.from("user_settings").select("created_at").eq("user_id", userId).maybeSingle(),
    count((q) => q.eq("entry_type", "note")), count((q) => q.eq("entry_type", "task").eq("completed", false)), count((q) => q.eq("entry_type", "task").eq("completed", true)),
  ]);
  for (const r of [debts, goals, shared, habits, lessons, diary, nodes, profile, settings]) if (r.error) fail();
  return {
    userId, timezone: profile.data?.timezone || "Europe/Moscow", startedAt: settings.data?.created_at ?? null,
    transactions: tx.rows, txTruncated: tx.truncated, words: words.rows,
    debts: debts.data ?? [], goals: goals.data ?? [], sharedDebts: shared.data ?? [], habits: habits.data ?? [], lessons: lessons.data ?? [],
    diaryRecent: diary.data ?? [], diaryCounts: { notes, tasksOpen, tasksDone }, mapNodes: nodes.data ?? [],
  };
}

function planned(h: any, iso: string) {
  if (h.created_at && iso < String(h.created_at).slice(0, 10)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  if (h.schedule_type === "once") return h.show_date === iso;
  if (h.schedule_type === "weekly") return Array.isArray(h.weekdays) && h.weekdays.includes(d.getUTCDay());
  if (h.schedule_type === "monthly") return Array.isArray(h.month_days) && h.month_days.includes(d.getUTCDate());
  return true;
}

/** Plain-code statistics per habit; the model only reads the numbers. */
export function habitStats(h: any, today: string) {
  const done = new Set<string>(Array.isArray(h.completed_dates) ? h.completed_dates.map((d: unknown) => String(d).slice(0, 10)) : []);
  let plan30 = 0, done30 = 0, done7 = 0;
  for (let i = 0; i < 30; i++) {
    const day = addDays(today, -i);
    if (planned(h, day)) { plan30++; if (done.has(day)) { done30++; } }
    if (i < 7 && done.has(day)) done7++;
  }
  let streak = 0;
  for (let i = 0; i < 400; i++) {
    const day = addDays(today, -i);
    if (!planned(h, day)) { if (h.schedule_type === "once" || (h.created_at && day < String(h.created_at).slice(0, 10))) break; continue; }
    if (done.has(day)) streak++; else if (i > 0) break;
  }
  const last = [...done].sort().pop() ?? null;
  return { plan30, done30, done7, total: done.size, streak, last, rate: plan30 ? Math.round((done30 / plan30) * 100) : null, plannedToday: planned(h, today), doneToday: done.has(today) };
}

function money(rows: any[]) {
  const by: Record<string, { income: number; expense: number; n: number }> = {};
  for (const t of rows) {
    const c = t.currency || "$"; by[c] ??= { income: 0, expense: 0, n: 0 };
    by[c].n++; if (t.type === "income") by[c].income += Number(t.amount) || 0; else by[c].expense += Number(t.amount) || 0;
  }
  const parts = Object.entries(by).map(([c, v]) => `${c}: доходы ${num(v.income)}, расходы ${num(v.expense)}, остаток ${num(v.income - v.expense)}, операций ${v.n}`);
  return parts.length ? parts.join(" | ") : "нет операций";
}

export function formatSnapshot(s: Snapshot, now = new Date()): string {
  const today = isoInZone(now, s.timezone), month = today.slice(0, 7);
  const prevMonth = addDays(`${month}-01`, -1).slice(0, 7), from30 = addDays(today, -29);
  const tx = s.transactions.map((t) => ({ ...t, day: isoInZone(new Date(t.created_at), s.timezone) }));
  const cur = tx.filter((t) => t.day.startsWith(month)), prev = tx.filter((t) => t.day.startsWith(prevMonth));
  const cats: Record<string, number> = {};
  for (const t of cur) if (t.type !== "income") { const k = `${t.category || "без категории"} (${t.currency || "$"})`; cats[k] = (cats[k] || 0) + (Number(t.amount) || 0); }
  const top = Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k}: ${num(v)}`).join("; ");

  const left = (d: any) => Math.max(0, num(d.total_amount || d.amount) - num(d.paid_amount));
  const openDebts = s.debts.filter((d) => left(d) > 0), closedDebts = s.debts.length - openDebts.length;
  const goalsDone = s.goals.filter((g) => g.is_completed || (num(g.target_amount) > 0 && num(g.current_amount) >= num(g.target_amount)));
  const goalsOpen = s.goals.filter((g) => !goalsDone.includes(g));
  const shared = s.sharedDebts.filter((d) => d.status === "active");

  const hs = s.habits.map((h) => ({ h, st: habitStats(h, today) }));
  const todayPlan = hs.filter((x) => x.st.plannedToday), plan30 = hs.reduce((n, x) => n + x.st.plan30, 0), done30 = hs.reduce((n, x) => n + x.st.done30, 0);
  const totalCompletions = hs.reduce((n, x) => n + x.st.total, 0);

  const mastered = s.words.filter((w) => w.mastered).length;
  const levels: Record<string, [number, number]> = {};
  for (const w of s.words) { const l = (levels[w.level] ??= [0, 0]); l[0]++; if (w.mastered) l[1]++; }
  const lessonsDone = s.lessons.filter((l) => l.completed), next = s.lessons.find((l) => !l.completed);
  const lastLesson = lessonsDone.map((l) => l.completed_at).filter(Boolean).sort().pop();

  const children: Record<string, number> = {}, parent: Record<string, string | null> = {};
  for (const n of s.mapNodes) { parent[n.id] = n.parent_id; if (n.parent_id) children[n.parent_id] = (children[n.parent_id] || 0) + 1; }
  const rootOf = (id: string) => { let c = id; for (let i = 0; i < 50 && parent[c]; i++) c = parent[c] as string; return c; };
  const size: Record<string, number> = {};
  for (const n of s.mapNodes) { const r = rootOf(n.id); size[r] = (size[r] || 0) + 1; }
  const roots = s.mapNodes.filter((n) => n.is_root);
  const days = s.startedAt ? Math.max(0, Math.floor((now.getTime() - Date.parse(s.startedAt)) / 86400_000)) : null;
  const list = (rows: string[], empty: string) => rows.length ? rows.map((r) => `- ${r}`).join("\n") : `- ${empty}`;

  return [
    `=== ДАННЫЕ ПОЛЬЗОВАТЕЛЯ В CUBE (только чтение; снимок на ${today}, часовой пояс ${s.timezone}) ===`,
    "ФИНАНСЫ (суммы по валюте каждой операции, без конвертации)",
    `Текущий месяц ${month} (идёт ${Number(today.slice(8))}-й день из ${new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate()}): ${money(cur)}`,
    `Прошлый месяц ${prevMonth}: ${money(prev)}`,
    `Последние 30 дней: ${money(tx.filter((t) => t.day >= from30))}`,
    `Категории расходов за текущий месяц: ${top || "нет расходов"}`,
    s.txTruncated ? "Внимание: операций очень много, учтены только последние 3000." : "",
    "Последние операции:",
    list(tx.slice(0, 12).map((t) => `${t.day} ${t.type === "income" ? "доход" : "расход"} ${num(t.amount)} ${t.currency || "$"} — ${cut(t.category, 30)}${t.description ? ` (${cut(t.description, 50)})` : ""}`), "операций за текущий и прошлый месяц нет"),
    "",
    `ЛИЧНЫЕ ДОЛГИ: активных ${openDebts.length}, погашено ${closedDebts}, общий остаток ${openDebts.reduce((n, d) => n + left(d), 0)} (валюта долгов и целей — основная валюта пользователя, ассистенту не известна)`,
    list(openDebts.slice(0, 15).map((d) => `${cut(d.name, 50)}: остаток ${left(d)} из ${num(d.total_amount || d.amount)}, выплачено ${num(d.paid_amount)}, срок ${d.deadline ?? "не указан"}, платёж в день ${num(d.daily_payment) ? num(d.daily_payment) : "не рассчитан"}${Number(d.interest_rate) ? `, ставка ${Number(d.interest_rate)}%` : ""}`), "активных долгов нет"),
    `СОЦИАЛЬНЫЕ (совместные) ДОЛГИ: активных ${shared.length}`,
    list(shared.slice(0, 10).map((d) => `${d.creditor_user_id === s.userId ? "мне должны" : "я должен"}: ${cut(d.description, 50)} — ${num(d.amount)}, подтверждено выплат ${num(d.paid_amount)}, срок ${d.deadline ?? "не указан"}`), "нет"),
    `ФИНАНСОВЫЕ ЦЕЛИ: в работе ${goalsOpen.length}, достигнуто ${goalsDone.length}`,
    list(goalsOpen.slice(0, 15).map((g) => `${cut(g.name, 50)}: накоплено ${num(g.current_amount)} из ${num(g.target_amount)} (${num(g.target_amount) ? Math.round((num(g.current_amount) / num(g.target_amount)) * 100) : 0}%), осталось ${Math.max(0, num(g.target_amount) - num(g.current_amount))}, срок ${g.deadline ?? "не указан"}, в день ${num(g.daily_contribution) ? num(g.daily_contribution) : "не рассчитано"}`), "целей в работе нет"),
    "",
    `ПРИВЫЧКИ: всего ${s.habits.length}; на сегодня запланировано ${todayPlan.length}, выполнено ${todayPlan.filter((x) => x.st.doneToday).length}; за 30 дней выполнено ${done30} из ${plan30} запланированных${plan30 ? ` (${Math.round((done30 / plan30) * 100)}%)` : ""}`,
    list(hs.slice(0, 30).map(({ h, st }) => `${cut(h.name, 50)} [${({ once: "единожды", weekly: "еженедельно", monthly: "ежемесячно" } as Record<string, string>)[h.schedule_type] ?? "ежедневно"}${h.time ? `, ${String(h.time).slice(0, 5)}` : ""}]: за 30 дней ${st.done30}/${st.plan30}${st.rate == null ? "" : ` (${st.rate}%)`}, за 7 дней ${st.done7}, серия ${st.streak}, всего ${st.total}, последнее выполнение ${st.last ?? "ни разу"}`), "привычек нет"),
    "",
    `АНГЛИЙСКИЙ: слов в словаре ${s.words.length}, выучено ${mastered}${Object.keys(levels).length ? `; по уровням: ${Object.entries(levels).sort().map(([l, v]) => `ур.${l} ${v[1]}/${v[0]}`).join(", ")}` : ""}`,
    s.lessons.length ? `План уроков: уровень ${s.lessons[0].level}, пройдено ${lessonsDone.length} из ${s.lessons.length}; следующий: ${next ? `день ${next.day_number} «${cut(next.title, 60)}»` : "все уроки пройдены"}; последний урок пройден ${lastLesson ? isoInZone(new Date(lastLesson), s.timezone) : "ни разу"}` : "План уроков на 30 дней не создан",
    "",
    `ДНЕВНИК: заметок ${s.diaryCounts.notes}; задач открыто ${s.diaryCounts.tasksOpen}, выполнено ${s.diaryCounts.tasksDone}`,
    "Последние записи:",
    list(s.diaryRecent.slice(0, 10).map((e) => `${isoInZone(new Date(e.created_at), s.timezone)} ${e.entry_type === "task" ? (e.completed ? "задача ✓" : "задача ☐") : "заметка"}${e.mood ? ` (${cut(e.mood, 15)})` : ""}: ${cut(e.content, 140)}`), "записей нет"),
    "",
    `MIND MAP: карт ${roots.length}, узлов всего ${s.mapNodes.length}`,
    list(roots.slice(0, 10).map((r) => `${cut(r.title, 60)}: веток первого уровня ${children[r.id] || 0}, узлов ${size[r.id] || 1}`), "карт нет"),
    "",
    `ОБЩИЙ ПРОГРЕСС: ${days == null ? "дата начала неизвестна" : `в Cube ${days} дн.`}; выполнений привычек за всё время ${totalCompletions}; достигнуто целей ${goalsDone.length}; погашено долгов ${closedDebts}; выполнено задач ${s.diaryCounts.tasksDone}; выучено слов ${mastered}; пройдено уроков ${lessonsDone.length}`,
    "НЕ ВИДНО АССИСТЕНТУ: ежемесячные (регулярные) расходы, основная валюта, результаты экзаменов по блокам английского и категории привычек хранятся на устройстве; переписки с людьми не передаются.",
    "=== КОНЕЦ ДАННЫХ ===",
  ].filter((line) => line !== "").join("\n").replace(/\n\n\n+/g, "\n\n");
}
