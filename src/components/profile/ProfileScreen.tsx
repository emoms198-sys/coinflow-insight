import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft, BookOpen, Bot, CalendarCheck, CheckSquare, ChevronRight, Flame, GraduationCap, ImageIcon, Network, Pencil,
  Quote, Settings as SettingsIcon, Trophy, Wallet, Zap, type LucideIcon,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ChatAvatar } from "@/components/chat/ChatAvatar";
import Settings from "@/components/Settings";
import Achievements from "@/components/Achievements";
import { useFinance, type Screen } from "@/contexts/FinanceContext";
import { PROFILE_EXTRAS_KEY, useMyProfile, useProfileProgress, useStoredAchievements } from "@/hooks/useProfile";
import { useDailyQuote } from "@/hooks/useDailyQuote";
import { getCover } from "@/lib/profile/covers";
import { navigateToScreen } from "@/lib/navigation";
import { EditProfileDialog } from "./EditProfileDialog";
import { CoverPicker } from "./CoverPicker";
import { PathCard } from "./PathCard";

interface StatCardProps {
  testId: string;
  icon: LucideIcon;
  title: string;
  onClick: () => void;
  wide?: boolean;
  empty?: string | null;
  children: ReactNode;
}

function StatCard({ testId, icon: Icon, title, onClick, wide, empty, children }: StatCardProps) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      data-testid={testId}
      whileTap={{ scale: 0.98 }}
      className={`card-glass group relative min-w-0 overflow-hidden p-4 text-left ${wide ? "col-span-2" : ""}`}
    >
      <span className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full bg-primary/15 blur-2xl" />
      <span className="relative flex items-center gap-2">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon size={16} /></span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{title}</span>
        <ChevronRight size={16} className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </span>
      <span className="relative mt-3 block">
        {empty ? <span className="block text-xs leading-relaxed text-muted-foreground">{empty}</span> : children}
      </span>
    </motion.button>
  );
}

const Metric = ({ value, label, accent }: { value: ReactNode; label: string; accent?: boolean }) => (
  <span className="block min-w-0">
    <span className={`block truncate text-lg font-bold tabular-nums leading-tight ${accent ? "text-primary" : "text-foreground"}`}>{value}</span>
    <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
  </span>
);

const Bar = ({ percent }: { percent: number }) => (
  <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-secondary">
    <motion.span className="block h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(100, percent))}%` }} transition={{ duration: 0.8, ease: "easeOut" }} />
  </span>
);

const ProfileScreen = ({ onClose }: { onClose: () => void }) => {
  const { t, language, currency } = useFinance();
  const queryClient = useQueryClient();
  const profile = useMyProfile();
  const { progress, stats, ready, error, refetch } = useProfileProgress();
  const stored = useStoredAchievements();
  const { quote } = useDailyQuote();
  const [view, setView] = useState<"main" | "settings" | "achievements">("main");
  const [editing, setEditing] = useState(false);
  const [pickingCover, setPickingCover] = useState(false);

  // Opening the profile always shows fresh numbers.
  useEffect(() => { queryClient.invalidateQueries({ queryKey: PROFILE_EXTRAS_KEY }); }, [queryClient]);

  // The cover shown before the current one stays underneath, so a new cover fades in over it.
  const coverId = getCover(profile.data?.coverId).id;
  const lastCoverId = useRef(coverId);
  const [previousCoverId, setPreviousCoverId] = useState<string | null>(null);
  useEffect(() => {
    if (lastCoverId.current !== coverId) {
      setPreviousCoverId(lastCoverId.current);
      lastCoverId.current = coverId;
    }
  }, [coverId]);

  if (view === "settings") return <Settings onClose={() => setView("main")} />;
  if (view === "achievements") return <Achievements onClose={() => setView("main")} />;

  const locale = language === "ru" ? "ru-RU" : "en-US";
  const money = (amount: number, symbol: string = currency) => `${symbol}${Math.round(amount).toLocaleString(locale)}`;
  const go = (screen: Screen) => () => (screen === "dashboard" ? onClose() : navigateToScreen(screen));

  const data = profile.data;
  const cover = getCover(data?.coverId);
  const name = data?.fullName || data?.email?.split("@")[0] || "Cube";
  const since = data?.createdAt
    ? new Date(data.createdAt).toLocaleDateString(locale, { month: "long", year: "numeric" })
    : null;
  const awards = stored.data?.length ?? 0;
  const loading = !ready || stored.isLoading;
  const failed = error || stored.isError;
  const previousCover = previousCoverId ? getCover(previousCoverId) : null;
  const mainMonth = stats.finance.month[0];
  const otherMonths = stats.finance.month.slice(1);

  return (
    <div className="mx-auto max-w-md pb-28" data-testid="profile-screen">
      {/* Cover */}
      <div className="relative overflow-hidden rounded-b-[2rem] shadow-2xl">
        <div className="absolute inset-0 bg-photo" />
        {data && (
          <div className="absolute inset-0 animate-cover-drift">
            {previousCover && <img src={previousCover.src} alt="" className="absolute inset-0 h-full w-full object-cover" />}
            <img
              key={cover.id}
              src={cover.src}
              alt=""
              data-testid="profile-cover"
              data-cover={cover.id}
              className="absolute inset-0 h-full w-full object-cover animate-in fade-in duration-1000"
            />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-photo/65 via-photo/25 to-photo/90" />

        <div className="relative px-5 pb-5 pt-8 text-photo-foreground">
          <div className="flex items-center justify-between">
            <button type="button" onClick={onClose} aria-label={t("На главный экран", "Back to home")} className="grid h-10 w-10 place-items-center rounded-full photo-glass">
              <ArrowLeft size={18} />
            </button>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setView("achievements")} aria-label={t("Достижения", "Achievements")} className="relative grid h-10 w-10 place-items-center rounded-full photo-glass">
                <Trophy size={18} className="text-gold" />
                {awards > 0 && (
                  <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[9px] font-bold text-photo">{awards}</span>
                )}
              </button>
              <button type="button" onClick={() => setView("settings")} aria-label={t("Настройки", "Settings")} className="grid h-10 w-10 place-items-center rounded-full photo-glass">
                <SettingsIcon size={18} />
              </button>
            </div>
          </div>

          <div className="mt-10 flex items-end gap-4">
            <div className="relative shrink-0">
              <span className="absolute -inset-1 rounded-full bg-gradient-to-br from-primary via-gold/70 to-primary/40 opacity-90 blur-[2px]" />
              <ChatAvatar path={data?.avatarPath} name={name} className="relative h-20 w-20 border-2 border-photo-foreground/80" fallbackClassName="bg-photo text-2xl font-semibold text-photo-foreground" />
            </div>
            <div className="min-w-0 flex-1 pb-1">
              {profile.isLoading ? (
                <Skeleton className="h-7 w-40 bg-photo-foreground/20" />
              ) : (
                <h1 className="truncate text-2xl font-bold leading-tight" data-testid="profile-name">{name}</h1>
              )}
              {data?.username && <p className="truncate text-sm text-photo-foreground/80" data-testid="profile-username">@{data.username}</p>}
              {since && <p className="mt-0.5 text-xs text-photo-foreground/65">{t(`В Cube с ${since}`, `In Cube since ${since}`)}</p>}
            </div>
          </div>

          {data?.bio && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-photo-foreground/85">{data.bio}</p>}

          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => setEditing(true)} disabled={!data} className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-full photo-glass px-4 text-sm font-medium disabled:opacity-50">
              <Pencil size={14} />{t("Редактировать", "Edit profile")}
            </button>
            <button type="button" onClick={() => setPickingCover(true)} disabled={!data} className="inline-flex h-9 items-center justify-center gap-2 rounded-full photo-glass px-4 text-sm font-medium disabled:opacity-50">
              <ImageIcon size={14} />{t("Обложка", "Cover")}
            </button>
          </div>

          {quote && (
            <div className="relative mt-4 rounded-2xl photo-glass p-3 pl-9">
              <Quote size={16} className="absolute left-3 top-3 text-gold" />
              <p className="text-[13px] italic leading-relaxed">«{quote.quote}»</p>
              {quote.author && <p className="mt-1 text-[11px] text-photo-foreground/65">— {quote.author}</p>}
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-2" data-testid="profile-activity">
            {[
              { icon: CalendarCheck, value: loading ? "…" : stats.activeDays30, label: t("активных дней за 30", "active days of 30") },
              { icon: Flame, value: loading ? "…" : stats.habits.streak, label: t("дней подряд с привычками", "day habit streak") },
              { icon: Trophy, value: stored.isLoading ? "…" : `${awards}/${progress.length}`, label: t("наград получено", "awards earned") },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl photo-glass px-2 py-2.5 text-center">
                <item.icon size={14} className="mx-auto text-gold" />
                <p className="mt-1 text-lg font-bold tabular-nums leading-none">{item.value}</p>
                <p className="mt-1 text-[10px] leading-tight text-photo-foreground/70">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-6 px-5 pt-6">
        {profile.isError && (
          <div className="card-glass flex items-center justify-between gap-3 p-4">
            <p className="text-sm text-foreground">{t("Не удалось загрузить данные профиля.", "Could not load the profile.")}</p>
            <Button size="sm" variant="secondary" onClick={() => profile.refetch()}>{t("Повторить", "Retry")}</Button>
          </div>
        )}

        {failed ? (
          <div className="card-glass space-y-3 p-6 text-center">
            <p className="text-sm text-foreground">{t("Не удалось загрузить статистику. Проверьте соединение.", "Could not load statistics. Check your connection.")}</p>
            <Button variant="secondary" onClick={() => { refetch(); stored.refetch(); }}>{t("Повторить", "Retry")}</Button>
          </div>
        ) : loading ? (
          <div className="grid grid-cols-2 gap-3" data-testid="profile-loading">
            <Skeleton className="col-span-2 h-36 rounded-2xl" />
            {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
          </div>
        ) : (
          <>
            <PathCard progress={progress} stored={stored.data ?? []} onOpen={() => setView("achievements")} />

            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-foreground">{t("Мой прогресс", "My progress")}</h2>
              <div className="grid grid-cols-2 gap-3">
                <StatCard
                  testId="stat-finance" icon={Wallet} title={t("Финансы", "Finance")} onClick={go("dashboard")} wide
                  empty={stats.finance.hasData ? null : t("Запишите первую операцию, цель или долг — здесь появится сводка.", "Record a transaction, goal or debt to see a summary here.")}
                >
                  <span className="grid grid-cols-3 gap-3">
                    <Metric value={mainMonth ? money(mainMonth.income, mainMonth.currency) : "—"} label={t("доходы за месяц", "income this month")} accent />
                    <Metric value={mainMonth ? money(mainMonth.expense, mainMonth.currency) : "—"} label={t("расходы за месяц", "spent this month")} />
                    <Metric value={stats.finance.goalsTotal ? money(stats.finance.saved) : "—"} label={t("накоплено", "saved")} />
                  </span>
                  {otherMonths.length > 0 && (
                    <span className="mt-2 block text-[11px] text-muted-foreground">
                      {otherMonths.map((row) => `${money(row.income, row.currency)} / ${money(row.expense, row.currency)}`).join(" · ")}
                    </span>
                  )}
                  {stats.finance.goalsPercent !== null && (
                    <>
                      <span className="mt-3 flex justify-between text-[11px] text-muted-foreground">
                        <span>{t(`Цели: ${stats.finance.goalsDone} из ${stats.finance.goalsTotal} достигнуто`, `Goals: ${stats.finance.goalsDone} of ${stats.finance.goalsTotal} reached`)}</span>
                        <span className="tabular-nums">{stats.finance.goalsPercent}%</span>
                      </span>
                      <Bar percent={stats.finance.goalsPercent} />
                    </>
                  )}
                  {stats.finance.hasDebts && (
                    <span className="mt-3 flex justify-between gap-2 text-[11px] text-muted-foreground">
                      <span>{t("Долги погашено:", "Debts paid:")} <span className="font-semibold text-foreground">{money(stats.finance.debtPaid)}</span></span>
                      <span>{t("осталось:", "left:")} <span className="font-semibold text-foreground">{money(stats.finance.debtRemaining)}</span></span>
                    </span>
                  )}
                </StatCard>

                <StatCard
                  testId="stat-habits" icon={Zap} title={t("Привычки", "Habits")} onClick={go("habits")}
                  empty={stats.habits.hasData ? null : t("Добавьте первую привычку.", "Add your first habit.")}
                >
                  <span className="grid grid-cols-2 gap-2">
                    <Metric value={stats.habits.marks} label={t("выполнено", "completed")} accent />
                    <Metric value={stats.habits.bestStreak} label={t("лучшая серия", "best streak")} />
                  </span>
                  <span className="mt-3 flex justify-between text-[11px] text-muted-foreground">
                    <span>{t("За 30 дней", "Last 30 days")}</span>
                    <span className="tabular-nums">{stats.habits.rate30 === null ? "—" : `${stats.habits.rate30}%`}</span>
                  </span>
                  <Bar percent={stats.habits.rate30 ?? 0} />
                </StatCard>

                <StatCard
                  testId="stat-english" icon={GraduationCap} title={t("Английский", "English")} onClick={go("english")}
                  empty={stats.english.hasData ? null : t("Изучите первое слово или урок.", "Learn your first word or lesson.")}
                >
                  <span className="grid grid-cols-2 gap-2">
                    <Metric value={stats.english.words} label={t("слов изучено", "words learned")} accent />
                    <Metric value={stats.english.lessonsDone} label={t("уроков", "lessons")} />
                  </span>
                  <span className="mt-3 flex justify-between text-[11px] text-muted-foreground">
                    <span>{stats.english.level ? t(`Уровень ${stats.english.level}`, `Level ${stats.english.level}`) : t("Словарь Cube", "Cube vocabulary")}</span>
                    <span className="tabular-nums">{stats.english.wordsPercent ?? 0}%</span>
                  </span>
                  <Bar percent={stats.english.wordsPercent ?? 0} />
                </StatCard>

                <StatCard
                  testId="stat-tasks" icon={CheckSquare} title={t("Задачи", "Tasks")} onClick={go("diary")}
                  empty={stats.tasks.hasData ? null : t("Создайте первую задачу в дневнике.", "Create your first task in the diary.")}
                >
                  <span className="grid grid-cols-2 gap-2">
                    <Metric value={stats.tasks.done} label={t("выполнено", "done")} accent />
                    <Metric value={stats.tasks.active} label={t("активных", "active")} />
                  </span>
                  <span className="mt-3 flex justify-between text-[11px] text-muted-foreground">
                    <span>{t("Выполнение", "Completion")}</span>
                    <span className="tabular-nums">{stats.tasks.percent ?? 0}%</span>
                  </span>
                  <Bar percent={stats.tasks.percent ?? 0} />
                </StatCard>

                <StatCard
                  testId="stat-diary" icon={BookOpen} title={t("Дневник", "Diary")} onClick={go("diary")}
                  empty={stats.diary.entries || stats.mindMaps ? null : t("Сделайте первую запись или майнд-карту.", "Write your first note or mind map.")}
                >
                  <span className="grid grid-cols-2 gap-2">
                    <Metric value={stats.diary.notes} label={t("заметок", "notes")} accent />
                    <Metric value={stats.diary.entries} label={t("всего записей", "entries in total")} />
                  </span>
                  <span className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
                    <Network size={13} className="text-primary" />
                    <span>{t("Майнд-карт:", "Mind maps:")} <span className="font-semibold text-foreground" data-testid="stat-mindmaps">{stats.mindMaps}</span></span>
                  </span>
                </StatCard>
              </div>
            </section>
          </>
        )}

        <motion.button
          type="button"
          onClick={go("ai_chat")}
          data-testid="ai-mentor"
          whileTap={{ scale: 0.98 }}
          className="group relative flex w-full items-center gap-4 overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/20 via-card to-card p-4 text-left shadow-xl"
        >
          <span className="pointer-events-none absolute -left-8 -top-10 h-32 w-32 rounded-full bg-primary/25 blur-3xl" />
          <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg"><Bot size={22} /></span>
          <span className="relative min-w-0 flex-1">
            <span className="block text-sm font-semibold text-foreground">{t("Твой персональный AI-наставник", "Your personal AI mentor")}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{t("Разберёт твои записи и подскажет следующий шаг", "Reviews your records and suggests the next step")}</span>
          </span>
          <ChevronRight size={18} className="relative shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </motion.button>
      </div>

      <EditProfileDialog open={editing} onOpenChange={setEditing} />
      <CoverPicker open={pickingCover} onOpenChange={setPickingCover} />
    </div>
  );
};

export default ProfileScreen;
