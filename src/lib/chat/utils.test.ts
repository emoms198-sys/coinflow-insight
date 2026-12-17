import { describe, expect, it } from "vitest";
import { buildAttachmentPath, canUseChatPermission, isChatNearBottom, isValidUsername, MAX_CHAT_FILE_SIZE, normalizeUsername, validateChatFile } from "./utils";

describe("Cube Chat rules", () => {
  it("follows new messages only when the reader is near the bottom", () => {
    expect(isChatNearBottom(2000, 1500, 500)).toBe(true);
    expect(isChatNearBottom(2000, 1460, 500)).toBe(true);
    expect(isChatNearBottom(2000, 100, 500)).toBe(false);
  });
  it("restricts invitations and info editing to managers when admins is selected", () => {
    expect(canUseChatPermission("owner", "admins")).toBe(true);
    expect(canUseChatPermission("admin", "admins")).toBe(true);
    expect(canUseChatPermission("moderator", "admins")).toBe(false);
    expect(canUseChatPermission("member", "admins")).toBe(false);
  });

  it("allows participants but never outsiders when members is selected", () => {
    expect(canUseChatPermission("member", "members")).toBe(true);
    expect(canUseChatPermission("moderator", "members")).toBe(true);
    expect(canUseChatPermission("", "members")).toBe(false);
  });
  it("normalizes usernames case-insensitively and without @", () => {
    expect(normalizeUsername("  @Alexander ")).toBe("alexander");
    expect(isValidUsername("@marat_25")).toBe(true);
    expect(isValidUsername("a")).toBe(false);
    expect(isValidUsername("two words")).toBe(false);
  });

  it("rejects files above the agreed 25 MB limit", () => {
    expect(validateChatFile({ size: MAX_CHAT_FILE_SIZE, type: "image/png" })).toBeNull();
    expect(validateChatFile({ size: MAX_CHAT_FILE_SIZE + 1, type: "image/png" })).toBe("Размер файла превышает 25 МБ");
  });

  it("allows documents and media but rejects executable files", () => {
    expect(validateChatFile({ size: 1000, type: "application/pdf" })).toBeNull();
    expect(validateChatFile({ size: 1000, type: "video/mp4" })).toBeNull();
    expect(validateChatFile({ size: 1000, type: "application/x-msdownload" })).toBe("Этот формат файла не поддерживается");
  });

  it("places each attachment inside its conversation and message folders", () => {
    const path = buildAttachmentPath("conversation", "message", "../my report.pdf");
    expect(path.startsWith("conversation/message/")).toBe(true);
    expect(path).not.toContain("../");
    expect(path.endsWith("my_report.pdf")).toBe(true);
  });
});
