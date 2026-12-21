import { describe, expect, it } from "vitest";
import { daysWithEntries, entryExcerpt, entryTitle, filterEntries, isDraftEmpty, matchesSearch, type DiaryLike } from "./entries";

const entry = (patch: Partial<DiaryLike>): DiaryLike => ({
  id: "1", text: "", date: "2026-12-20T10:00:00", entryType: "note", completed: false,
  title: "", mood: "", gratitude: "", summary: "", lessons: "", photos: [], ...patch,
});

describe("diary entries", () => {
  it("uses the given title, otherwise the first line of the text", () => {
    expect(entryTitle(entry({ title: "Вечер", text: "Долгий день" }))).toBe("Вечер");
    expect(entryTitle(entry({ text: "\nПервая строка\nВторая" }))).toBe("Первая строка");
    expect(entryTitle(entry({}))).toBe("Без названия");
    expect(entryExcerpt(entry({ text: "Первая строка\nВторая" }))).toBe("Вторая");
    expect(entryExcerpt(entry({ title: "Вечер", text: "Первая строка" }))).toBe("Первая строка");
  });

  it("searches the title and every optional section", () => {
    const item = entry({ title: "Прогулка", text: "Парк", gratitude: "За солнце", summary: "Спокойно", lessons: "Не спешить" });
    for (const query of ["прогул", "ПАРК", "солнце", "спокойно", "спешить"]) expect(matchesSearch(item, query)).toBe(true);
    expect(matchesSearch(item, "море")).toBe(false);
  });

  it("filters by kind, day and search together", () => {
    const list = [
      entry({ id: "a", text: "Заметка", date: "2026-12-20T09:00:00" }),
      entry({ id: "b", text: "Карта идей", date: "2026-12-20T11:00:00" }),
      entry({ id: "c", text: "Купить хлеб", entryType: "task", date: "2026-12-19T09:00:00" }),
    ];
    const mapIds = new Set(["b"]);
    expect(filterEntries(list, { kind: "journal", mapIds }).map((item) => item.id)).toEqual(["a"]);
    expect(filterEntries(list, { kind: "maps", mapIds }).map((item) => item.id)).toEqual(["b"]);
    expect(filterEntries(list, { kind: "tasks", mapIds }).map((item) => item.id)).toEqual(["c"]);
    expect(filterEntries(list, { day: "2026-12-20", mapIds }).map((item) => item.id)).toEqual(["a", "b"]);
    expect(filterEntries(list, { day: "2026-12-20", query: "идей", mapIds }).map((item) => item.id)).toEqual(["b"]);
    expect([...daysWithEntries(list)].sort()).toEqual(["2026-12-19", "2026-12-20"]);
  });

  it("treats an entry with every field blank as nothing to save", () => {
    expect(isDraftEmpty(entry({ text: "  ", title: " " }))).toBe(true);
    expect(isDraftEmpty(entry({ mood: "calm" }))).toBe(false);
    expect(isDraftEmpty(entry({ photos: ["u/e/p.jpg"] }))).toBe(false);
  });
});
