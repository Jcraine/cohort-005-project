// Refund Eligibility — see CONTEXT.md. The one place these rules live; the
// course page and the refund action both ask here.

export const REFUND_WINDOW_DAYS = 14;
export const REFUND_WATCH_LIMIT_SECONDS = 2 * 60 * 60;
export const REFUND_COMPLETION_LIMIT = 0.5;

export type RefundFacts = {
  purchasedAt: string;
  today: Date;
  amountPaid: number;
  hasRequestedRefundRequest: boolean;
  isClaimedTeamSeat: boolean;
  lessonCount: number;
  completedLessonCount: number;
  secondsWatched: number;
};

export type RefundIneligibility =
  | "already-requested"
  | "claimed-team-seat"
  | "window-closed"
  | "too-much-completed"
  | "too-much-watched";

export type RefundEligibility =
  | {
      eligible: true;
      refundableAmount: number;
      lastDayOfRefundWindow: string;
    }
  | { eligible: false; ineligibility: RefundIneligibility };

// The Refund Window is counted in whole calendar days, not hours — someone
// who buys at 23:00 still gets the whole of their fourteenth day.
function calendarDay(when: Date): string {
  const month = String(when.getMonth() + 1).padStart(2, "0");
  const day = String(when.getDate()).padStart(2, "0");
  return `${when.getFullYear()}-${month}-${day}`;
}

export function assessRefundEligibility(facts: RefundFacts): RefundEligibility {
  if (facts.hasRequestedRefundRequest) {
    return { eligible: false, ineligibility: "already-requested" };
  }

  if (facts.isClaimedTeamSeat) {
    return { eligible: false, ineligibility: "claimed-team-seat" };
  }

  const purchasedAt = new Date(facts.purchasedAt);
  const windowEnd = new Date(purchasedAt);
  windowEnd.setDate(windowEnd.getDate() + REFUND_WINDOW_DAYS);
  const firstDay = calendarDay(purchasedAt);
  const lastDayOfRefundWindow = calendarDay(windowEnd);
  const today = calendarDay(facts.today);

  if (today < firstDay || today > lastDayOfRefundWindow) {
    return { eligible: false, ineligibility: "window-closed" };
  }

  if (
    facts.lessonCount > 0 &&
    facts.completedLessonCount / facts.lessonCount >= REFUND_COMPLETION_LIMIT
  ) {
    return { eligible: false, ineligibility: "too-much-completed" };
  }

  if (facts.secondsWatched >= REFUND_WATCH_LIMIT_SECONDS) {
    return { eligible: false, ineligibility: "too-much-watched" };
  }

  return {
    eligible: true,
    refundableAmount: facts.amountPaid,
    lastDayOfRefundWindow,
  };
}
