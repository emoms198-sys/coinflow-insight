import { describe, expect, it } from "vitest";
import { appliedPayment, daysLeft, isAgreedDebt, isSettled, progressPercent, recommendedDaily, remainingAmount, socialDebtState } from "./plan";

const now = new Date("2026-12-01T12:00:00Z");

describe("debt and goal plan", () => {
  it("spreads what is left over the days to the deadline", () => {
    expect(daysLeft("2026-12-11T12:00:00Z", now)).toBe(10);
    expect(recommendedDaily(10000, 4000, "2026-12-11T12:00:00Z", 0, now)).toBe(600);
  });
  it("treats a passed deadline as one day and never recommends more than is left", () => {
    expect(daysLeft("2026-11-01", now)).toBe(1);
    expect(recommendedDaily(500, 200, "2026-11-01", 0, now)).toBe(300);
  });
  it("falls back to the budget amount without a deadline", () => {
    expect(recommendedDaily(1000, 0, "", 40.4, now)).toBe(40);
    expect(recommendedDaily(1000, 0, undefined, 0, now)).toBe(0);
  });
  it("recommends nothing once settled", () => {
    expect(recommendedDaily(1000, 1000, "2026-12-11", 50, now)).toBe(0);
    expect(isSettled(1000, 1000)).toBe(true);
    expect(isSettled(0, 0)).toBe(false);
  });
  it("never applies a payment past the total", () => {
    expect(appliedPayment(1000, 900, 500)).toBe(100);
    expect(appliedPayment(1000, 1000, 50)).toBe(0);
    expect(appliedPayment(1000, 0, -5)).toBe(0);
    expect(remainingAmount(1000, 1200)).toBe(0);
    expect(progressPercent(1000, 250)).toBe(25);
  });
});

describe("social debt consent", () => {
  const base = { status: "active", debtor_user_id: null, pending_debtor_id: null, invite_token: null };
  it("is not an agreed obligation until the other side accepts", () => {
    expect(socialDebtState({ ...base, pending_debtor_id: "u2" })).toBe("invited");
    expect(isAgreedDebt({ ...base })).toBe(false);
    expect(socialDebtState({ ...base, invite_token: "t" })).toBe("link");
    expect(socialDebtState(base)).toBe("private");
  });
  it("becomes confirmed after acceptance", () => {
    expect(socialDebtState({ ...base, debtor_user_id: "u2" })).toBe("confirmed");
    expect(isAgreedDebt({ ...base, debtor_user_id: "u2" })).toBe(true);
    expect(isAgreedDebt({ status: "revoked", debtor_user_id: "u2" })).toBe(false);
  });
});
