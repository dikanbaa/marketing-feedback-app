import Link from "next/link";
import { notFound } from "next/navigation";

import {
  addPlatformGithubRepo,
  deletePlatform,
  removePlatformGithubRepo,
  updatePlatform,
} from "@/app/admin/platforms/actions";
import { requireAdmin } from "@/lib/authz";
import { isGithubConfigured } from "@/lib/github";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PlatformFormFields } from "@/components/platforms/platform-form-fields";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Edit Platform",
};

export default async function EditPlatformPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { id } = await props.params;
  const { error } = await props.searchParams;

  const [platform, platformRepos, faqCount, labelCount] = await Promise.all([
    prisma.platform.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        userGuideUrl: true,
        color: true,
        serviceStatus: true,
        serviceStatusTitle: true,
        serviceStatusMessage: true,
      },
    }),
    prisma.platformGithubRepo.findMany({
      where: { platformId: id },
      orderBy: [{ owner: "asc" }, { repo: "asc" }],
      select: { id: true, owner: true, repo: true },
    }),
    prisma.platformFaq.count({ where: { platformId: id } }),
    prisma.label.count({ where: { platformId: id } }),
  ]);
  if (!platform) notFound();

  const githubEnabled = isGithubConfigured();
  const errorMessage =
    error === "conflict"
      ? "That slug is already in use."
      : error === "repo_invalid"
        ? "Enter a GitHub repo in owner/repo format."
        : error === "repo_conflict"
          ? "That repo is already connected."
          : error === "github_unconfigured"
            ? "GitHub integration is not configured."
          : error
            ? "Please check the fields and try again."
            : null;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Edit platform</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Update platform details. Deleting a platform will remove all its feedback.
        </p>
      </div>

      {errorMessage ? (
        <div className="rounded-md border border-zinc-200 bg-white p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          {errorMessage}
        </div>
      ) : null}

      <form
        action={async (formData) => {
          "use server";
          await updatePlatform(platform.id, formData);
        }}
        className="space-y-4"
      >
        <PlatformFormFields
          defaults={{
            name: platform.name,
            slug: platform.slug,
            description: platform.description,
            userGuideUrl: platform.userGuideUrl,
            serviceStatus: platform.serviceStatus,
            serviceStatusTitle: platform.serviceStatusTitle,
            serviceStatusMessage: platform.serviceStatusMessage,
            color: platform.color,
          }}
          showSlugHelp={false}
        />

        <div className="flex flex-wrap gap-2">
          <Button type="submit">Save</Button>
          <Button asChild type="button" variant="secondary">
            <Link href="/admin/platforms">Back</Link>
          </Button>
        </div>
      </form>

      <div className="space-y-2">
        <h2 className="text-lg font-semibold tracking-tight">FAQs</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {faqCount === 0
            ? "No FAQs yet."
            : `${faqCount} FAQ${faqCount === 1 ? "" : "s"} configured.`}
        </p>
        <Button asChild size="sm" variant="secondary">
          <Link href={`/admin/platforms/${platform.id}/faqs`}>Manage FAQs</Link>
        </Button>
      </div>

      <div className="space-y-2">
        <h2 className="text-lg font-semibold tracking-tight">Labels</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {labelCount === 0
            ? "No labels yet."
            : `${labelCount} label${labelCount === 1 ? "" : "s"} configured.`}
        </p>
        <Button asChild size="sm" variant="secondary">
          <Link href={`/admin/platforms/${platform.id}/labels`}>Manage Labels</Link>
        </Button>
      </div>

      {githubEnabled ? (
        <div className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold tracking-tight">
              GitHub repo connections
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Planned feedback will be created as GitHub issues in these repos.
            </p>
          </div>

          <form
            action={async (formData) => {
              "use server";
              await addPlatformGithubRepo(platform.id, formData);
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <div className="min-w-[240px] space-y-2">
              <label className="text-sm font-medium">Repo</label>
              <Input name="repo" placeholder="org/repo" required />
            </div>
            <Button type="submit">Add repo</Button>
          </form>

          {platformRepos.length === 0 ? (
            <div className="rounded-md border border-zinc-200 bg-white p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
              No repos connected yet.
            </div>
          ) : (
            <div className="space-y-2">
              {platformRepos.map((repo) => (
                <div
                  key={repo.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  <div className="font-medium">
                    {repo.owner}/{repo.repo}
                  </div>
                  <form
                    action={async () => {
                      "use server";
                      await removePlatformGithubRepo(platform.id, repo.id);
                    }}
                  >
                    <Button type="submit" size="sm" variant="secondary">
                      Remove
                    </Button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <form
        action={async () => {
          "use server";
          await deletePlatform(platform.id);
        }}
      >
        <Button type="submit" variant="destructive">
          Delete platform
        </Button>
      </form>
    </div>
  );
}

