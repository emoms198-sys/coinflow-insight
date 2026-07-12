// Timezone helpers for converting a local wall-clock time (HH:MM) in a given
// IANA timezone into a UTC "HH:MM:SS" string suitable for a Postgres TIME column.

export function tzOffsetMinutes(tz: string, date: Date = new Date()): number {
  try {
    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const parts = Object.fromEntries(
      dtf.formatToParts(date).map((p) => [p.type, p.value]),
    );
    const asUTC = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
    );
    return Math.round((asUTC - date.getTime()) / 60000);
  } catch {
    return 0;
  }
}

/** Convert "HH:MM" local time in `tz` to a UTC "HH:MM:00" string. */
export function localTimeToUtcTime(hhmm: string, tz: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return "00:00:00";
  const offset = tzOffsetMinutes(tz || "Europe/Moscow", new Date());
  let utc = h * 60 + m - offset;
  utc = ((utc % 1440) + 1440) % 1440;
  const uh = String(Math.floor(utc / 60)).padStart(2, "0");
  const um = String(utc % 60).padStart(2, "0");
  return `${uh}:${um}:00`;
}

export async function fetchUserTimezone(
  supabase: { from: (t: string) => any; auth: { getUser: () => Promise<any> } },
): Promise<string> {
  try {
    const { data: u } = await supabase.auth.getUser();
    if (!u?.user) return "Europe/Moscow";
    const { data } = await supabase
      .from("profiles")
      .select("timezone")
      .eq("id", u.user.id)
      .maybeSingle();
    return (data?.timezone as string) || "Europe/Moscow";
  } catch {
    return "Europe/Moscow";
  }
}
