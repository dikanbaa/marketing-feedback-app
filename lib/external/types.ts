// ═══════════════════════════════════════════════════════════
// External API Response Types
// ═══════════════════════════════════════════════════════════

/**
 * A single feedback item from the external API.
 * Stripped of PII (no email addresses).
 */
export interface ExternalFeedbackItem {
  id: string;
  title: string;
  description: string;
  type: string; // FeedbackType enum value
  status: string; // FeedbackStatus enum value
  voteScore: number;
  platformSlug: string;
  platformName: string;
  authorName: string; // NO email!
  labels: string[]; // label names only
  commentCount: number;
  createdAt: string; // ISO date
  updatedAt: string; // ISO date
  lastActivityAt: string; // ISO date — max of updatedAt, latest comment, latest vote
}

/**
 * Detailed feedback item with comments and vote count.
 * Extends ExternalFeedbackItem with additional data.
 */
export interface ExternalFeedbackDetail extends ExternalFeedbackItem {
  comments: ExternalComment[];
  voteCount: number;
  duplicateOfId: string | null;
}

/**
 * A comment on a feedback item.
 * Stripped of PII (no email addresses).
 */
export interface ExternalComment {
  id: string;
  content: string;
  authorName: string; // NO email!
  isOfficial: boolean;
  createdAt: string; // ISO date
}

/**
 * A platform or product that receives feedback.
 */
export interface ExternalPlatform {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  serviceStatus: string; // PlatformServiceStatus enum value
  feedbackCount: number;
  openCount: number;
  color: string | null;
}

/**
 * Aggregated statistics about feedback across platforms.
 */
export interface ExternalStats {
  totalFeedback: number;
  byType: Record<string, number>;
  byStatus: Record<string, number>;
  byPlatform: Record<
    string,
    { name: string; count: number; openCount: number }
  >;
  recentActivityCount: number;
  topByVotes: Array<{
    id: string;
    title: string;
    voteScore: number;
    platformSlug: string;
    status: string;
  }>;
}

/**
 * Paginated response wrapper for list endpoints.
 */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}
