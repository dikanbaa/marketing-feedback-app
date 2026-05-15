import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  formatFeedbackCard,
  formatFeedbackList,
  formatMyActivity,
  formatPlatformList,
  formatRelativeTime,
  formatRoadmap,
  STATUS_PRESENTATION,
  TYPE_PRESENTATION,
} from "@/lib/mcp/formatters";
import {
  FIXTURE_NOW,
  PULSE_BASE_URL,
  sampleFeedbackDetail,
  sampleFeedbackDetailNoComments,
  sampleFeedbackDetailOneComment,
  sampleFeedbackList0,
  sampleFeedbackList1,
  sampleFeedbackList5,
  sampleFeedbackList50,
  sampleFeedbackListAllStatuses,
  sampleFeedbackListAllTypes,
  sampleMyActivity,
  sampleMyActivityEmpty,
  samplePlatformList,
  samplePlatformListSingle,
  sampleRoadmap,
} from "./fixtures";

describe("formatters", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(FIXTURE_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("STATUS_PRESENTATION", () => {
    it("covers every FeedbackStatus enum value with emoji + label", () => {
      expect(STATUS_PRESENTATION).toMatchSnapshot();
    });
  });

  describe("TYPE_PRESENTATION", () => {
    it("covers every FeedbackType enum value with emoji + label", () => {
      expect(TYPE_PRESENTATION).toMatchSnapshot();
    });
  });

  describe("formatRelativeTime", () => {
    it("returns 'just now' for sub-minute deltas", () => {
      expect(formatRelativeTime("2026-05-15T11:59:50Z")).toBe("just now");
    });

    it("returns minute-grained label", () => {
      expect(formatRelativeTime("2026-05-15T11:55:00Z")).toBe("5m ago");
    });

    it("returns hour-grained label", () => {
      expect(formatRelativeTime("2026-05-15T09:00:00Z")).toBe("3h ago");
    });

    it("returns day-grained label with proper plural", () => {
      expect(formatRelativeTime("2026-05-13T12:00:00Z")).toBe("2 days ago");
      expect(formatRelativeTime("2026-05-14T12:00:00Z")).toBe("1 day ago");
    });

    it("drops year for same-year absolute fallback", () => {
      expect(formatRelativeTime("2026-03-12T10:00:00Z")).toBe("Mar 12");
    });

    it("includes year for different-year absolute fallback", () => {
      expect(formatRelativeTime("2024-03-12T10:00:00Z")).toBe("Mar 12, 2024");
    });

    it("falls back to absolute formatting for future dates", () => {
      expect(formatRelativeTime("2027-01-15T10:00:00Z")).toBe("Jan 15, 2027");
    });

    it("returns the raw input on unparseable dates", () => {
      expect(formatRelativeTime("not-a-date")).toBe("not-a-date");
    });
  });

  describe("formatFeedbackCard", () => {
    it("renders rich card with many comments", () => {
      expect(
        formatFeedbackCard(sampleFeedbackDetail, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });

    it("renders card with no comments", () => {
      expect(
        formatFeedbackCard(sampleFeedbackDetailNoComments, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });

    it("renders card with exactly one comment (singular grammar)", () => {
      expect(
        formatFeedbackCard(sampleFeedbackDetailOneComment, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });

    it("trims trailing slash on baseUrl", () => {
      const out = formatFeedbackCard(sampleFeedbackDetail, "https://x.test/");
      expect(out).toContain("https://x.test/feedback/fbk_a1b2c3");
      expect(out).not.toContain("https://x.test//feedback");
    });
  });

  describe("formatFeedbackList", () => {
    it("renders friendly empty state for 0 results", () => {
      expect(
        formatFeedbackList(sampleFeedbackList0, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });

    it("renders compact card for a single result", () => {
      expect(
        formatFeedbackList(sampleFeedbackList1, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });

    it("renders cards for 5 results (boundary)", () => {
      expect(
        formatFeedbackList(sampleFeedbackList5, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });

    it("renders Markdown table for 50 results", () => {
      expect(
        formatFeedbackList(sampleFeedbackList50, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });

    it("appends pagination footer when total > items.length", () => {
      const out = formatFeedbackList(sampleFeedbackList5, PULSE_BASE_URL, {
        total: 137,
      });
      expect(out).toContain("Showing 5 of 137");
    });

    it("hides platform column when showPlatform is false", () => {
      const out = formatFeedbackList(sampleFeedbackList50, PULSE_BASE_URL, {
        showPlatform: false,
      });
      expect(out).not.toContain("| Platform |");
      expect(out).toContain("| Title |");
    });

    it("renders all 9 statuses across cards", () => {
      expect(
        formatFeedbackList(sampleFeedbackListAllStatuses, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });

    it("renders all 5 types across cards", () => {
      expect(
        formatFeedbackList(sampleFeedbackListAllTypes, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });
  });

  describe("formatPlatformList", () => {
    it("renders friendly empty state", () => {
      expect(formatPlatformList([], PULSE_BASE_URL)).toMatchSnapshot();
    });

    it("renders single platform as card", () => {
      expect(
        formatPlatformList(samplePlatformListSingle, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });

    it("renders multi-platform list", () => {
      expect(
        formatPlatformList(samplePlatformList, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });
  });

  describe("formatRoadmap", () => {
    it("renders multi-release roadmap with mixed item kinds", () => {
      expect(formatRoadmap(sampleRoadmap, PULSE_BASE_URL)).toMatchSnapshot();
    });

    it("renders friendly empty roadmap state", () => {
      expect(formatRoadmap([], PULSE_BASE_URL)).toMatchSnapshot();
    });
  });

  describe("formatMyActivity", () => {
    it("renders full activity overview", () => {
      expect(
        formatMyActivity(sampleMyActivity, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });

    it("renders empty-state activity overview", () => {
      expect(
        formatMyActivity(sampleMyActivityEmpty, PULSE_BASE_URL),
      ).toMatchSnapshot();
    });
  });

  describe("PII safety", () => {
    it("contains no email-shaped strings in any rendered output", () => {
      const corpus = [
        formatFeedbackCard(sampleFeedbackDetail, PULSE_BASE_URL),
        formatFeedbackCard(sampleFeedbackDetailNoComments, PULSE_BASE_URL),
        formatFeedbackCard(sampleFeedbackDetailOneComment, PULSE_BASE_URL),
        formatFeedbackList(sampleFeedbackList0, PULSE_BASE_URL),
        formatFeedbackList(sampleFeedbackList1, PULSE_BASE_URL),
        formatFeedbackList(sampleFeedbackList5, PULSE_BASE_URL),
        formatFeedbackList(sampleFeedbackList50, PULSE_BASE_URL),
        formatFeedbackList(sampleFeedbackListAllStatuses, PULSE_BASE_URL),
        formatFeedbackList(sampleFeedbackListAllTypes, PULSE_BASE_URL),
        formatPlatformList(samplePlatformList, PULSE_BASE_URL),
        formatRoadmap(sampleRoadmap, PULSE_BASE_URL),
        formatMyActivity(sampleMyActivity, PULSE_BASE_URL),
      ].join("\n");

      const emailRegex = /@[a-z0-9.-]+\.[a-z]+/i;
      expect(emailRegex.test(corpus)).toBe(false);
    });
  });
});
