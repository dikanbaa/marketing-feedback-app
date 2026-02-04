import { notFound } from "next/navigation";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { fetchGithubReleases } from "@/lib/github";
import { PlatformView } from "./platform-view";

export const dynamic = "force-dynamic";

export default async function PlatformPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;

  const session = await getSession();

  const platform = await prisma.platform.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      color: true,
      userGuideUrl: true,
      serviceStatus: true,
      serviceStatusMessage: true,
    },
  });
  if (!platform) notFound();

  const [items, faqs, platformRepos] = await Promise.all([
    prisma.feedback.findMany({
      where: { platformId: platform.id },
      orderBy: [{ voteScore: "desc" }, { createdAt: "desc" }],
      take: 20,
      include: {
        author: { select: { name: true, email: true } },
        _count: { select: { comments: true } },
      },
    }),
    prisma.platformFaq.findMany({
      where: { platformId: platform.id },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: { id: true, question: true, answer: true },
    }),
    prisma.platformGithubRepo.findMany({
      where: { platformId: platform.id },
      select: { owner: true, repo: true },
    }),
  ]);

  const releaseNotesResults = await Promise.all(
    platformRepos.map(async (repo) => {
      const result = await fetchGithubReleases({
        owner: repo.owner,
        repo: repo.repo,
      });
      return { repo: `${repo.owner}/${repo.repo}`, ...result };
    })
  );
  const releaseNotes = releaseNotesResults
    .flatMap((result) =>
      result.releases.map((release) => ({
        ...release,
        repo: result.repo,
      }))
    )
    .sort((a, b) => {
      const aTime = a.publishedAt ? Date.parse(a.publishedAt) : 0;
      const bTime = b.publishedAt ? Date.parse(b.publishedAt) : 0;
      return bTime - aTime;
    });
  const releaseNoteErrors = releaseNotesResults
    .filter((result) => result.error)
    .map((result) => ({
      repo: result.repo,
      message: result.error ?? "GitHub API error",
      status: result.status,
    }));

  const releaseReadIds =
    session?.user && releaseNotes.length > 0
      ? (
          await prisma.releaseRead.findMany({
            where: {
              userId: session.user.id,
              releaseId: { in: releaseNotes.map((note) => String(note.id)) },
            },
            select: { releaseId: true },
          })
        ).map((read) => read.releaseId)
      : [];

  const userVotes = session?.user
    ? await prisma.vote.findMany({
        where: {
          userId: session.user.id,
          feedbackId: { in: items.map((i) => i.id) },
        },
        select: { feedbackId: true, value: true },
      })
    : [];

  const userVoteMap = new Map(userVotes.map((v) => [v.feedbackId, v.value]));

  return (
    <PlatformView
      platform={platform}
      userGuideHref={platform.userGuideUrl ? `/${platform.slug}/user-guide` : undefined}
      feedbackItems={items.map((item) => ({
        ...item,
        userVote: userVoteMap.get(item.id) === 1 ? 1 : null,
        commentCount: item._count.comments,
        authorName: item.author.name ?? item.author.email ?? "Unknown",
        successSubtype: item.successSubtype ?? null,
      }))}
      canVote={!!session?.user}
      currentUserId={session?.user?.id ?? null}
      faqs={faqs}
      releaseNotes={releaseNotes}
      releaseNoteRepos={platformRepos.map((repo) => `${repo.owner}/${repo.repo}`)}
      releaseNoteErrors={releaseNoteErrors}
      releaseReadIds={releaseReadIds}
      canMarkReleaseRead={!!session?.user}
      manageFaqsHref={
        session?.user.role === "ADMIN"
          ? `/admin/platforms/${platform.id}/faqs`
          : undefined
      }
    />
  );
}
