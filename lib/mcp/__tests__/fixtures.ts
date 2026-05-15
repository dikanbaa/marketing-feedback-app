import type {
  ExternalComment,
  ExternalFeedbackDetail,
  ExternalFeedbackItem,
  ExternalPlatform,
} from "@/lib/external/types";

/**
 * Tests MUST call `vi.setSystemTime(FIXTURE_NOW)` before invoking
 * formatters that compute relative time, otherwise snapshots drift.
 */
export const FIXTURE_NOW = new Date("2026-05-15T12:00:00Z");

const ISO = {
  justNow: "2026-05-15T11:59:50Z",
  fiveMinAgo: "2026-05-15T11:55:00Z",
  threeHoursAgo: "2026-05-15T09:00:00Z",
  twoDaysAgo: "2026-05-13T12:00:00Z",
  thisYearMar12: "2026-03-12T10:00:00Z",
  lastYearMar12: "2024-03-12T10:00:00Z",
  oneHourAgo: "2026-05-15T11:00:00Z",
};

export const noComments: ExternalComment[] = [];

export const oneComment: ExternalComment[] = [
  {
    id: "cmt_001",
    content: "Confirmed on macOS Sonoma 14.4 — same stack trace.",
    authorName: "Marcus T.",
    isOfficial: false,
    createdAt: ISO.oneHourAgo,
  },
];

export const manyComments: ExternalComment[] = [
  {
    id: "cmt_010",
    content: "Initial repro: open dashboard, refresh once, console throws.",
    authorName: "Priya S.",
    isOfficial: false,
    createdAt: ISO.twoDaysAgo,
  },
  {
    id: "cmt_011",
    content: "Triaged. Targeting next sprint — owner assigned.",
    authorName: "Owen R.",
    isOfficial: true,
    createdAt: ISO.thisYearMar12,
  },
  {
    id: "cmt_012",
    content: "Workaround: hard reload (Cmd+Shift+R) clears the stale cache.",
    authorName: "Diego M.",
    isOfficial: false,
    createdAt: ISO.threeHoursAgo,
  },
  {
    id: "cmt_013",
    content: "Root cause identified — service worker registration race.",
    authorName: "Owen R.",
    isOfficial: true,
    createdAt: ISO.fiveMinAgo,
  },
  {
    id: "cmt_014",
    content: "Patch staged in release/2026.05 — review pending.",
    authorName: "Owen R.",
    isOfficial: true,
    createdAt: ISO.justNow,
  },
];

export const sampleFeedbackDetail: ExternalFeedbackDetail = {
  id: "fbk_a1b2c3",
  title: "Dashboard charts flicker on first load in dark mode",
  description:
    "When opening the Risk Calc dashboard with the dark theme active, the\n" +
    "chart panels flash white for ~200ms before settling. Happens on every\n" +
    "fresh navigation. Reproducible on Chrome 124+ and Safari 17.",
  type: "BUG",
  status: "IN_PROGRESS",
  voteScore: 42,
  platformSlug: "risk-calc",
  platformName: "Risk Calc",
  authorName: "Priya S.",
  labels: ["dark-mode", "regression", "P1"],
  commentCount: 5,
  createdAt: ISO.twoDaysAgo,
  updatedAt: ISO.justNow,
  lastActivityAt: ISO.justNow,
  comments: manyComments,
  voteCount: 47,
  duplicateOfId: null,
};

export const sampleFeedbackDetailNoComments: ExternalFeedbackDetail = {
  ...sampleFeedbackDetail,
  id: "fbk_z9y8x7",
  title: "Add CSV export to portfolio summary table",
  description: "Power users want to pull weekly snapshots into Excel.",
  type: "FEATURE",
  status: "PLANNED",
  voteScore: 18,
  commentCount: 0,
  comments: noComments,
  voteCount: 18,
  lastActivityAt: ISO.fiveMinAgo,
  updatedAt: ISO.fiveMinAgo,
  authorName: "Alice K.",
};

export const sampleFeedbackDetailOneComment: ExternalFeedbackDetail = {
  ...sampleFeedbackDetail,
  id: "fbk_q4w5e6",
  title: "Tooltip text wraps awkwardly on long metric names",
  description:
    "Metrics like *Liquidity Coverage Ratio (Stressed)* overflow the\n" +
    "tooltip box and clip the close button.",
  type: "IMPROVEMENT",
  status: "UNDER_REVIEW",
  voteScore: 7,
  commentCount: 1,
  comments: oneComment,
  voteCount: 7,
  lastActivityAt: ISO.oneHourAgo,
  updatedAt: ISO.oneHourAgo,
  authorName: "Tomás L.",
};

const baseListItem = (
  i: number,
  overrides: Partial<ExternalFeedbackItem> = {},
): ExternalFeedbackItem => ({
  id: `fbk_${String(i).padStart(4, "0")}`,
  title: `Feedback item number ${i}`,
  description: `Description for item ${i}.`,
  type: "OTHER",
  status: "NEW",
  voteScore: i,
  platformSlug: "risk-calc",
  platformName: "Risk Calc",
  authorName: `User ${i}`,
  labels: [],
  commentCount: 0,
  createdAt: ISO.twoDaysAgo,
  updatedAt: ISO.fiveMinAgo,
  lastActivityAt: ISO.fiveMinAgo,
  ...overrides,
});

export const sampleFeedbackList0: ExternalFeedbackItem[] = [];

export const sampleFeedbackList1: ExternalFeedbackItem[] = [
  baseListItem(1, {
    id: "fbk_solo01",
    title: "Single result example",
    type: "BUG",
    status: "NEW",
    voteScore: 3,
    authorName: "Solo User",
    lastActivityAt: ISO.fiveMinAgo,
    commentCount: 2,
  }),
];

export const sampleFeedbackList5: ExternalFeedbackItem[] = [
  baseListItem(1, {
    id: "fbk_l5_001",
    title: "Saved filters reset after browser refresh",
    type: "BUG",
    status: "PLANNED",
    voteScore: 28,
    platformSlug: "portfolio-analyzer",
    platformName: "Portfolio Analyzer",
    authorName: "Marcus T.",
    labels: ["filters", "P2"],
    commentCount: 4,
    lastActivityAt: ISO.threeHoursAgo,
  }),
  baseListItem(2, {
    id: "fbk_l5_002",
    title: "Bulk-edit risk weights across selected loans",
    type: "FEATURE",
    status: "IN_PROGRESS",
    voteScore: 65,
    platformSlug: "risk-calc",
    platformName: "Risk Calc",
    authorName: "Diego M.",
    labels: ["bulk-edit"],
    commentCount: 12,
    lastActivityAt: ISO.fiveMinAgo,
  }),
  baseListItem(3, {
    id: "fbk_l5_003",
    title: "Onboarding tour saved 3 hours during last sprint review",
    type: "SUCCESS",
    status: "SHIPPED",
    voteScore: 19,
    platformSlug: "onboarding-hub",
    platformName: "Onboarding Hub",
    authorName: "Priya S.",
    labels: ["win"],
    commentCount: 1,
    lastActivityAt: ISO.twoDaysAgo,
  }),
  baseListItem(4, {
    id: "fbk_l5_004",
    title: "Export button alignment off by 2px on Safari",
    type: "IMPROVEMENT",
    status: "UNDER_REVIEW",
    voteScore: 4,
    platformSlug: "portfolio-analyzer",
    platformName: "Portfolio Analyzer",
    authorName: "Alice K.",
    labels: ["polish"],
    commentCount: 0,
    lastActivityAt: ISO.oneHourAgo,
  }),
  baseListItem(5, {
    id: "fbk_l5_005",
    title: "Keyboard shortcut request: jump to search",
    type: "FEATURE",
    status: "NEW",
    voteScore: 11,
    platformSlug: "risk-calc",
    platformName: "Risk Calc",
    authorName: "Owen R.",
    labels: [],
    commentCount: 2,
    lastActivityAt: ISO.justNow,
  }),
];

const STATUSES = [
  "NEW",
  "UNDER_REVIEW",
  "PLANNED",
  "IN_PROGRESS",
  "COMPLETED",
  "FIXED",
  "SHIPPED",
  "DECLINED",
  "NOT_A_BUG",
] as const;
const TYPES = ["BUG", "FEATURE", "IMPROVEMENT", "SUCCESS", "OTHER"] as const;
const PLATFORMS = [
  { slug: "risk-calc", name: "Risk Calc" },
  { slug: "portfolio-analyzer", name: "Portfolio Analyzer" },
  { slug: "onboarding-hub", name: "Onboarding Hub" },
];
const AUTHORS = [
  "Priya S.",
  "Marcus T.",
  "Diego M.",
  "Alice K.",
  "Owen R.",
  "Tomás L.",
];

export const sampleFeedbackList50: ExternalFeedbackItem[] = Array.from(
  { length: 50 },
  (_, i): ExternalFeedbackItem => {
    const platform = PLATFORMS[i % PLATFORMS.length];
    return {
      id: `fbk_l50_${String(i + 1).padStart(3, "0")}`,
      title: `Sample feedback ${i + 1}: refine ${platform.name.toLowerCase()} workflow`,
      description: `Concise description for item ${i + 1}.`,
      type: TYPES[i % TYPES.length],
      status: STATUSES[i % STATUSES.length],
      voteScore: ((i * 7) % 99) + 1,
      platformSlug: platform.slug,
      platformName: platform.name,
      authorName: AUTHORS[i % AUTHORS.length],
      labels: i % 3 === 0 ? ["P2"] : [],
      commentCount: i % 4,
      createdAt: ISO.twoDaysAgo,
      updatedAt: ISO.fiveMinAgo,
      lastActivityAt:
        i % 5 === 0
          ? ISO.justNow
          : i % 5 === 1
            ? ISO.fiveMinAgo
            : i % 5 === 2
              ? ISO.threeHoursAgo
              : i % 5 === 3
                ? ISO.twoDaysAgo
                : ISO.thisYearMar12,
    };
  },
);

export const sampleFeedbackListAllStatuses: ExternalFeedbackItem[] =
  STATUSES.map((status, i) =>
    baseListItem(i + 100, {
      id: `fbk_status_${status.toLowerCase()}`,
      title: `Status example: ${status}`,
      type: "OTHER",
      status,
      voteScore: 10 + i,
      authorName: AUTHORS[i % AUTHORS.length],
      lastActivityAt: ISO.fiveMinAgo,
    }),
  );

export const sampleFeedbackListAllTypes: ExternalFeedbackItem[] = TYPES.map(
  (type, i) =>
    baseListItem(i + 200, {
      id: `fbk_type_${type.toLowerCase()}`,
      title: `Type example: ${type}`,
      type,
      status: "NEW",
      voteScore: 20 + i,
      authorName: AUTHORS[i % AUTHORS.length],
      lastActivityAt: ISO.fiveMinAgo,
    }),
);

export const samplePlatformList: ExternalPlatform[] = [
  {
    id: "plat_001",
    name: "Risk Calc",
    slug: "risk-calc",
    description: "Credit risk modeling and scenario stress testing.",
    serviceStatus: "OPERATIONAL",
    feedbackCount: 184,
    openCount: 47,
    color: "#5b8def",
  },
  {
    id: "plat_002",
    name: "Portfolio Analyzer",
    slug: "portfolio-analyzer",
    description: "Multi-asset portfolio attribution and drift detection.",
    serviceStatus: "DEGRADED",
    feedbackCount: 92,
    openCount: 31,
    color: "#7b5bef",
  },
  {
    id: "plat_003",
    name: "Onboarding Hub",
    slug: "onboarding-hub",
    description: null,
    serviceStatus: "MAINTENANCE",
    feedbackCount: 23,
    openCount: 6,
    color: null,
  },
];

export const samplePlatformListSingle: ExternalPlatform[] = [
  samplePlatformList[0],
];

export interface RoadmapItemFixture {
  kind: "FEEDBACK" | "CUSTOM" | "GITHUB_ISSUE";
  title: string;
  url?: string;
  status?: string;
}

export interface RoadmapReleaseFixture {
  name: string;
  status: string;
  targetDate: string | null;
  items: RoadmapItemFixture[];
}

export const sampleRoadmap: RoadmapReleaseFixture[] = [
  {
    name: "May 2026 — Polish & Performance",
    status: "PUBLISHED",
    targetDate: "2026-05-30",
    items: [
      {
        kind: "FEEDBACK",
        title: "Dashboard charts flicker on first load in dark mode",
        url: "https://pulse.example/feedback/fbk_a1b2c3",
        status: "IN_PROGRESS",
      },
      {
        kind: "FEEDBACK",
        title: "Tooltip text wraps awkwardly on long metric names",
        url: "https://pulse.example/feedback/fbk_q4w5e6",
        status: "UNDER_REVIEW",
      },
      {
        kind: "CUSTOM",
        title: "Migrate chart engine to virtualized renderer",
      },
      {
        kind: "GITHUB_ISSUE",
        title: "Reduce bundle size below 220KB gzipped",
        url: "https://github.com/example/pulse/issues/482",
      },
    ],
  },
  {
    name: "June 2026 — Bulk Editing",
    status: "DRAFT",
    targetDate: "2026-06-27",
    items: [
      {
        kind: "FEEDBACK",
        title: "Bulk-edit risk weights across selected loans",
        url: "https://pulse.example/feedback/fbk_l5_002",
        status: "PLANNED",
      },
      {
        kind: "CUSTOM",
        title: "Multi-row selection model with keyboard shortcuts",
      },
    ],
  },
  {
    name: "Q3 2026 — Exploration",
    status: "DRAFT",
    targetDate: null,
    items: [],
  },
];

export interface MyActivityFixture {
  stats: { points: number; rank?: number } | null;
  badges: Array<{ key: string; earnedAt: string }>;
  authored: ExternalFeedbackItem[];
  voted: ExternalFeedbackItem[];
  watching: ExternalFeedbackItem[];
  commented: ExternalFeedbackItem[];
}

export const sampleMyActivity: MyActivityFixture = {
  stats: { points: 1240, rank: 7 },
  badges: [
    { key: "first-feedback", earnedAt: ISO.lastYearMar12 },
    { key: "ten-votes-cast", earnedAt: ISO.thisYearMar12 },
    { key: "comment-streak-5", earnedAt: ISO.fiveMinAgo },
  ],
  authored: sampleFeedbackList5.slice(0, 2),
  voted: sampleFeedbackList5.slice(2, 4),
  watching: sampleFeedbackList5.slice(0, 1),
  commented: sampleFeedbackList5.slice(1, 3),
};

export const sampleMyActivityEmpty: MyActivityFixture = {
  stats: null,
  badges: [],
  authored: [],
  voted: [],
  watching: [],
  commented: [],
};

export const PULSE_BASE_URL = "https://pulse.example";
