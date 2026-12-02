import { describe, it, expect } from "vitest";
import { assessRefundEligibility, type RefundFacts } from "./refunds";

const TWO_HOURS = 2 * 60 * 60;

function facts(overrides: Partial<RefundFacts> = {}): RefundFacts {
  return {
    purchasedAt: new Date(2026, 0, 1, 23, 0).toISOString(),
    today: new Date(2026, 0, 5, 12, 0),
    amountPaid: 4900,
    hasRequestedRefundRequest: false,
    isClaimedTeamSeat: false,
    lessonCount: 10,
    completedLessonCount: 0,
    secondsWatched: 0,
    ...overrides,
  };
}

describe("assessRefundEligibility", () => {
  it("is eligible for a fresh purchase", () => {
    expect(assessRefundEligibility(facts())).toEqual({
      eligible: true,
      refundableAmount: 4900,
      lastDayOfRefundWindow: "2026-01-15",
    });
  });

  describe("Refundable Amount", () => {
    it("is what the learner paid, not the list price", () => {
      const result = assessRefundEligibility(facts({ amountPaid: 2500 }));
      expect(result).toMatchObject({ eligible: true, refundableAmount: 2500 });
    });
  });

  describe("Refund Window", () => {
    it("includes the whole fourteenth calendar day", () => {
      const result = assessRefundEligibility(
        facts({ today: new Date(2026, 0, 15, 23, 59) })
      );
      expect(result.eligible).toBe(true);
    });

    it("closes after the fourteenth day", () => {
      const result = assessRefundEligibility(
        facts({ today: new Date(2026, 0, 16, 0, 1) })
      );
      expect(result).toMatchObject({
        eligible: false,
        ineligibility: "window-closed",
      });
    });
  });

  describe("completion limit", () => {
    it("rejects at half the lessons completed", () => {
      const result = assessRefundEligibility(
        facts({ completedLessonCount: 5 })
      );
      expect(result).toMatchObject({
        eligible: false,
        ineligibility: "too-much-completed",
      });
    });

    it("allows just under half the lessons completed", () => {
      const result = assessRefundEligibility(
        facts({ completedLessonCount: 4 })
      );
      expect(result.eligible).toBe(true);
    });

    it("does not apply to a course with no lessons", () => {
      const result = assessRefundEligibility(
        facts({ lessonCount: 0, completedLessonCount: 0 })
      );
      expect(result.eligible).toBe(true);
    });
  });

  describe("watch limit", () => {
    it("rejects at two hours watched", () => {
      const result = assessRefundEligibility(
        facts({ secondsWatched: TWO_HOURS })
      );
      expect(result).toMatchObject({
        eligible: false,
        ineligibility: "too-much-watched",
      });
    });

    it("allows just under two hours watched", () => {
      const result = assessRefundEligibility(
        facts({ secondsWatched: TWO_HOURS - 1 })
      );
      expect(result.eligible).toBe(true);
    });
  });

  it("rejects a claimed team seat", () => {
    const result = assessRefundEligibility(facts({ isClaimedTeamSeat: true }));
    expect(result).toMatchObject({
      eligible: false,
      ineligibility: "claimed-team-seat",
    });
  });

  it("rejects while a Refund Request is already Requested", () => {
    const result = assessRefundEligibility(
      facts({ hasRequestedRefundRequest: true })
    );
    expect(result).toMatchObject({
      eligible: false,
      ineligibility: "already-requested",
    });
  });
});
