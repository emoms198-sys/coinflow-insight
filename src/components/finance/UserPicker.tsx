import { useEffect, useState } from "react";
import { Check, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ChatAvatar } from "@/components/chat/ChatAvatar";
import { useFinance } from "@/contexts/FinanceContext";
import { personName, type DebtPerson } from "./useSharedDebts";

/** Choose a CUBE user: the caller's contacts first, or anyone found by name or username. */
export function UserPicker({ uid, selected, onSelect }: { uid: string; selected: DebtPerson | null; onSelect: (person: DebtPerson | null) => void }) {
  const { t } = useFinance();
  const [query, setQuery] = useState("");
  const [contacts, setContacts] = useState<DebtPerson[]>([]);
  const [results, setResults] = useState<DebtPerson[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase.from("contacts").select("contact_id").eq("user_id", uid).limit(200);
      const ids = (data ?? []).map((row) => row.contact_id);
      if (!ids.length) return;
      const { data: profiles } = await supabase.rpc("get_cube_profiles", { _ids: ids });
      if (active) setContacts((profiles ?? []) as DebtPerson[]);
    })();
    return () => { active = false; };
  }, [uid]);

  useEffect(() => {
    const text = query.trim().replace(/^@/, "");
    if (text.length < 2) { setResults([]); return; }
    let active = true;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      const { data } = await supabase.rpc("search_cube_users", { _query: text, _limit: 15 });
      if (active) { setResults(((data ?? []) as DebtPerson[]).filter((person) => person.id !== uid)); setSearching(false); }
    }, 300);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query, uid]);

  const searchingNow = query.trim().replace(/^@/, "").length >= 2;
  const list = searchingNow ? results : contacts;

  return (
    <div className="space-y-2" data-testid="user-picker">
      <div className="relative">
        <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input className="fin-input pl-9" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Имя или @username", "Name or @username")} aria-label={t("Поиск пользователя CUBE", "Search CUBE user")} />
      </div>
      <div className="max-h-44 space-y-1 overflow-y-auto">
        {list.map((person) => {
          const active = selected?.id === person.id;
          return (
            <button key={person.id} type="button" onClick={() => onSelect(active ? null : person)} aria-pressed={active} data-testid="user-option"
              className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left ${active ? "fin-soft" : "bg-background/50 hover:bg-secondary"}`}>
              <ChatAvatar path={person.avatar_url} name={personName(person, "C")} className="h-8 w-8" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-foreground">{personName(person, t("Пользователь CUBE", "CUBE user"))}</span>
                {person.username && <span className="block truncate text-[10px] text-muted-foreground">@{person.username}</span>}
              </span>
              {active && <Check size={15} />}
            </button>
          );
        })}
        {!list.length && (
          <p className="px-1 py-2 text-[11px] text-muted-foreground">
            {searchingNow ? (searching ? t("Поиск…", "Searching…") : t("Никого не найдено", "No one found")) : t("В контактах пока никого нет — найдите человека по username", "No contacts yet — find a person by username")}
          </p>
        )}
      </div>
    </div>
  );
}
