import { BadgeKey } from "@prisma/client";

export const POINTS = {
  vote: 1,
  comment: 3,
  idea: 5,
  success: 8,
  releaseRead: 1,
} as const;

export type BadgeMetric =
  | "totalPoints"
  | "voteCount"
  | "commentCount"
  | "ideaCount"
  | "successCount"
  | "releaseReadCount";

export type BadgeDefinition = {
  key: BadgeKey;
  title: string;
  description: string;
  metric: BadgeMetric;
  threshold: number;
};

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    key: BadgeKey.FIRST_VOTE,
    title: "First Vote",
    description: "Cast your first vote.",
    metric: "voteCount",
    threshold: 1,
  },
  {
    key: BadgeKey.FIRST_COMMENT,
    title: "First Comment",
    description: "Join the conversation with a comment.",
    metric: "commentCount",
    threshold: 1,
  },
  {
    key: BadgeKey.FIRST_IDEA,
    title: "First Idea",
    description: "Submit your first feedback idea.",
    metric: "ideaCount",
    threshold: 1,
  },
  {
    key: BadgeKey.FIRST_SUCCESS,
    title: "First Success",
    description: "Share your first success story.",
    metric: "successCount",
    threshold: 1,
  },
  {
    key: BadgeKey.FIRST_RELEASE_READ,
    title: "Release Reader",
    description: "Read your first release note.",
    metric: "releaseReadCount",
    threshold: 1,
  },
  {
    key: BadgeKey.CONTRIBUTOR_BRONZE,
    title: "Contributor Bronze",
    description: "Earn 50 total points.",
    metric: "totalPoints",
    threshold: 50,
  },
  {
    key: BadgeKey.CONTRIBUTOR_SILVER,
    title: "Contributor Silver",
    description: "Earn 150 total points.",
    metric: "totalPoints",
    threshold: 150,
  },
  {
    key: BadgeKey.CONTRIBUTOR_GOLD,
    title: "Contributor Gold",
    description: "Earn 500 total points.",
    metric: "totalPoints",
    threshold: 500,
  },
  {
    key: BadgeKey.IDEA_FACTORY_BRONZE,
    title: "Idea Factory Bronze",
    description: "Submit 5 feedback ideas.",
    metric: "ideaCount",
    threshold: 5,
  },
  {
    key: BadgeKey.IDEA_FACTORY_SILVER,
    title: "Idea Factory Silver",
    description: "Submit 20 feedback ideas.",
    metric: "ideaCount",
    threshold: 20,
  },
  {
    key: BadgeKey.IDEA_FACTORY_GOLD,
    title: "Idea Factory Gold",
    description: "Submit 50 feedback ideas.",
    metric: "ideaCount",
    threshold: 50,
  },
  {
    key: BadgeKey.COMMUNITY_HELPER_BRONZE,
    title: "Community Helper Bronze",
    description: "Post 5 comments.",
    metric: "commentCount",
    threshold: 5,
  },
  {
    key: BadgeKey.COMMUNITY_HELPER_SILVER,
    title: "Community Helper Silver",
    description: "Post 25 comments.",
    metric: "commentCount",
    threshold: 25,
  },
  {
    key: BadgeKey.COMMUNITY_HELPER_GOLD,
    title: "Community Helper Gold",
    description: "Post 100 comments.",
    metric: "commentCount",
    threshold: 100,
  },
];
