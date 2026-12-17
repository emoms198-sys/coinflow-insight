// Universal Cube AI edge function.
// Body: { user_id, section, action, data?, message? }
// section: finance | habits | english | diary | chat | general
// action:  analyze | suggest | report | mindmap | ask | coach
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { buildUserContext, contextToPromptBlock, callClaude, makeAdminClient } from "../_shared/cube_context.ts";

function safeJson(t: string): any {
  if (!t) return null;
  const fenced = t.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fenced ? fenced[1] : t).trim();
  const s = Math.min(...[raw.indexOf("{"), raw.indexOf("[")].filter((n) => n !== -1).concat([Infinity]));
  if (!Number.isFinite(s)) return null;
  const cand = raw.slice(s);
  try { return JSON.parse(cand); } catch {}
  for (let i = cand.length; i > 0; i--) {
    const c = cand[i - 1];
    if (c === "}" || c === "]") { try { return JSON.parse(cand.slice(0, i)); } catch {} }
  }
  return null;
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const BASE_SYSTEM =
  "Ты Cube AI — персональный ассистент приложения Cube (финансы, привычки, английский, дневник). " +
  "Отвечай ТОЛЬКО на русском, обращайся на «ты», кратко и по делу, с конкретными цифрами из контекста. " +
  "Не выдумывай данные, которых нет в контексте. Не пиши длинных вступлений.";

const sectionPrompts: Record<string, Record<string, { system: string; deep?: boolean; maxTokens?: number }>> = {
  finance: {
    analyze: {
      deep: true,
      maxTokens: 1400,
      system:
        "Проанализируй финансовое состояние пользователя. Верни СТРОГО JSON: " +
        `{"insights":[{"title":"...","body":"...","severity":"good|warn|bad"}]}. ` +
        "3-6 карточек. Обязательно затрагивай: кассовый разрыв, топ расходов, план закрытия долгов в срок " +
        "(укажи сколько откладывать в день), одну конкретную рекомендацию на сегодня. Никакого текста вне JSON.",
    },
    report: {
      deep: true, maxTokens: 1600,
      system: "Сформируй развёрнутый финансовый отчёт: состояние, риски, план на месяц. Markdown.",
    },
  },
  habits: {
    coach: {
      maxTokens: 900,
      system:
        "Ты AI-тренер по привычкам. Пользователь нажал на конкретную привычку. Дай персональный контент: " +
        "для зала — программу тренировки (упражнения/подходы/повторения), для медитации — пошаговую инструкцию, " +
        "для бега — план сегодняшней пробежки, для чтения — совет по фокусу и т.д. " +
        "Учитывай процент выполнения из контекста. Markdown, компактно.",
    },
    analyze: {
      deep: true, maxTokens: 1200,
      system:
        "Проанализируй привычки. Верни СТРОГО JSON: " +
        `{"insights":[{"title":"...","body":"...","severity":"good|warn|bad"}]}. ` +
        "Если привычка <50% — предупреди и объясни. Если >7 привычек — оцени вероятность бросить (в %) и предложи что убрать. " +
        "Никакого текста вне JSON.",
    },
  },
  english: {
    test: {
      maxTokens: 2000,
      system:
        "Сгенерируй входной тест английского языка из 25 вопросов нарастающей сложности (A1→C1). " +
        "Верни СТРОГО JSON: " +
        `{"questions":[{"q":"...","options":["a","b","c","d"],"correct":0,"level":"A1|A2|B1|B2|C1"}]}. ` +
        "Вопросы на русском объяснении задания, варианты на английском. Никакого текста вне JSON.",
    },
    evaluate: {
      maxTokens: 900,
      system:
        "На основе результатов теста (в data.answers) определи уровень пользователя и построй план обучения. " +
        "Верни СТРОГО JSON: " +
        `{"level":"A1|A2|B1|B2|C1","summary":"...","plan":["шаг1","шаг2","..."],"focusGrammar":["..."],"firstWords":["..."]}. ` +
        "Никакого текста вне JSON.",
    },
    ask: {
      maxTokens: 500,
      system:
        "Пользователь спрашивает про конкретное английское слово (в data.word). Объясни как его использовать " +
        "в разговорной речи: 2-3 примера с переводом, оттенки значения, частые ошибки. Markdown.",
    },
    plan_create: {
      maxTokens: 3500,
      system:
        "Составь персональный план изучения английского на 30 дней под уровень пользователя (в data.level: A1|A2|B1|B2|C1). " +
        "Каждый день ОДИН урок нарастающей сложности. Верни СТРОГО JSON: " +
        `{"days":[{"day":1,"lesson_type":"vocabulary|grammar|phrases|reading","title":"...","topic":"..."}, ...]}. ` +
        "Ровно 30 элементов, day от 1 до 30. Разнообразь темы: базовые фразы, времена, предлоги, идиомы, диалоги, чтение. " +
        "title краткий (до 6 слов), topic одно предложение о чём урок. Никакого текста вне JSON.",
    },
    lesson_generate: {
      maxTokens: 1400,
      system:
        "Сгенерируй полный контент одного урока английского. В data: {level, day_number, lesson_type, title, topic}. " +
        "Правила по уровню: A1/A2 — 10 слов + простое правило; B1/B2 — 5 слов + грамматическая конструкция + мини-текст для чтения; " +
        "C1 — 5 идиом/фразовых глаголов + упражнение на составление предложений. " +
        "Верни СТРОГО JSON: " +
        `{"content":"краткое объяснение темы (2-3 предложения)","words":[{"en":"...","tr":"[транскрипция]","ru":"перевод","example":"пример на английском"}],"grammar":"правило с примерами в markdown","exercise":"конкретное упражнение с ответом (можно скрыть под 'Ответ: ...')"}. ` +
        "Никакого текста вне JSON.",
    },
  },
  diary: {
    mindmap: {
      maxTokens: 1400,
      system:
        "Из текста заметки (data.note) построй Mind Map со свободной структурой. Ты сам решаешь ветки и подветки, " +
        "исходя из смысла заметки (бизнес, цель, проект и т.д.). Верни СТРОГО JSON: " +
        `{"title":"...","branches":[{"title":"...","children":["...","..."]}]}. ` +
        "От 4 до 8 веток, у каждой 2-6 подэлементов. Никакого текста вне JSON.",
    },
    mood: {
      maxTokens: 700,
      system: "Проанализируй паттерн настроения и содержания записей за неделю. Дай 1 наблюдение и 1 рекомендацию. Markdown.",
    },
  },
  general: {
    report: {
      deep: true, maxTokens: 1800,
      system:
        "Сформируй персональный отчёт по всем разделам: финансы (с цифрами и рекомендацией сколько откладывать), " +
        "привычки (что работает / что нет), английский (уровень и следующий шаг), общий вывод. Markdown, разделы через ##.",
    },
  },
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // The caller is always the signed-in user: a user_id in the body is ignored.
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: authData, error: authErr } = token ? await makeAdminClient().auth.getUser(token) : { data: null, error: new Error("no token") } as any;
    if (authErr || !authData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const user_id = authData.user.id;
    const body = await req.json();
    const { section = "general", action = "analyze", data = {} } = body;

    const cfg = sectionPrompts[section]?.[action];
    if (!cfg) {
      return new Response(JSON.stringify({ error: `Неизвестная связка ${section}/${action}` }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = makeAdminClient();
    const ctx = await buildUserContext(supabase, user_id);
    const model = cfg.deep ? "claude-sonnet-4-5" : "claude-haiku-4-5";

    const userMsg =
      `${contextToPromptBlock(ctx)}\n\n` +
      `ЗАПРОС (${section}/${action}):\n` +
      (data && Object.keys(data).length ? `DATA:\n${JSON.stringify(data)}` : "выполни задачу выше");

    let text = "";
    try {
      text = await callClaude({
        model,
        system: `${BASE_SYSTEM}\n${cfg.system}`,
        messages: [{ role: "user", content: userMsg }],
        maxTokens: cfg.maxTokens,
      });
    } catch (e: any) {
      // fallback: если sonnet не отвечает — переключаемся на haiku
      if (cfg.deep) {
        text = await callClaude({
          model: "claude-haiku-4-5",
          system: `${BASE_SYSTEM}\n${cfg.system}`,
          messages: [{ role: "user", content: userMsg }],
          maxTokens: cfg.maxTokens,
        });
      } else {
        throw e;
      }
    }

    // Side-effects for english plan actions
    try {
      if (section === "english" && action === "plan_create") {
        const parsed = safeJson(text);
        const days = parsed?.days ?? [];
        const level = data?.level || "A1";
        if (Array.isArray(days) && days.length) {
          // wipe & seed
          await supabase.from("english_daily_lessons").delete().eq("user_id", user_id);
          const rows = days.slice(0, 30).map((d: any, i: number) => ({
            user_id,
            day_number: Number(d.day) || i + 1,
            level,
            lesson_type: d.lesson_type || "vocabulary",
            title: String(d.title || `День ${i + 1}`).slice(0, 200),
            topic: String(d.topic || "").slice(0, 500),
          }));
          await supabase.from("english_daily_lessons").insert(rows);
        }
      } else if (section === "english" && action === "lesson_generate") {
        const parsed = safeJson(text);
        if (parsed && data?.day_number) {
          await supabase.from("english_daily_lessons").update({
            content: parsed.content ?? null,
            words: parsed.words ?? [],
            grammar: parsed.grammar ?? null,
            exercise: parsed.exercise ?? null,
          }).eq("user_id", user_id).eq("day_number", Number(data.day_number));
        }
      }
    } catch (sideErr) {
      console.error("side-effect error", sideErr);
    }

    // Save
    await supabase.from("ai_insights").insert({
      user_id, section, insight_type: action, content: text,
      metadata: { model, data },
    });

    return new Response(JSON.stringify({ text, model }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("cube_ai error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
