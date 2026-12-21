import { describe, expect, it } from "vitest";
import { NO_PERMISSIONS, canEditPost, communityCan, extractLinks, hasCommunityPanel, isValidPoll, splitLinks, summarizeReactions } from "./community";

describe("community permissions", () => {
  it("lets the creator do everything", () => {
    expect(communityCan("owner", null, "post")).toBe(true);
    expect(communityCan("owner", null, "appearance")).toBe(true);
  });

  it("gives a subscriber no publishing or management rights", () => {
    for (const key of ["post", "edit_own", "edit_others", "delete", "pin", "subscribers", "appearance"] as const) {
      expect(communityCan("member", { ...NO_PERMISSIONS, can_post: true, can_delete: true }, key)).toBe(false);
    }
    expect(hasCommunityPanel("member", null)).toBe(false);
  });

  it("gives an administrator or editor only the permissions the creator granted", () => {
    const granted = { ...NO_PERMISSIONS, can_post: true, can_edit_own: true };
    expect(communityCan("editor", granted, "post")).toBe(true);
    expect(communityCan("editor", granted, "delete")).toBe(false);
    expect(communityCan("admin", granted, "subscribers")).toBe(false);
    expect(communityCan("admin", null, "post")).toBe(false);
    expect(canEditPost("editor", granted, true)).toBe(true);
    expect(canEditPost("editor", granted, false)).toBe(false);
  });
});

describe("post reactions", () => {
  it("counts real reactions and finds the reader's single one", () => {
    const summary = summarizeReactions([
      { message_id: "m", user_id: "a", emoji: "🔥" },
      { message_id: "m", user_id: "b", emoji: "🔥" },
      { message_id: "m", user_id: "c", emoji: "👍" },
    ], "b");
    expect(summary.counts).toEqual({ "🔥": 2, "👍": 1 });
    expect(summary.mine).toBe("🔥");
    expect(summary.total).toBe(3);
    expect(summarizeReactions(undefined, "b")).toEqual({ counts: {}, mine: null, total: 0 });
  });
});

describe("post text", () => {
  it("finds links without trailing punctuation", () => {
    expect(extractLinks("Читайте https://cubetracer.com/a, и ещё https://example.org.")).toEqual(["https://cubetracer.com/a", "https://example.org"]);
    expect(splitLinks("до https://a.io после")).toEqual([
      { type: "text", value: "до " }, { type: "link", value: "https://a.io" }, { type: "text", value: " после" },
    ]);
  });

  it("requires a question and two to eight answers for a poll", () => {
    expect(isValidPoll("Вопрос?", ["Да", "Нет"])).toBe(true);
    expect(isValidPoll("Вопрос?", ["Да", "  "])).toBe(false);
    expect(isValidPoll("", ["Да", "Нет"])).toBe(false);
    expect(isValidPoll("Вопрос?", Array.from({ length: 9 }, (_, i) => `v${i}`))).toBe(false);
  });
});
