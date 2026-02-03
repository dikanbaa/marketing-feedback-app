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
import { PLATFORM_SERVICE_STATUS_OPTIONS } from "@/lib/platform-service-status";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PlatformDescriptionField } from "@/components/platform-description-field";

export const dynamic = "force-dynamic";

export default async function EditPlatformPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { id } = await props.params;
  const { error } = await props.searchParams;

  const [platform, platformRepos, faqCount] = await Promise.all([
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
        serviceStatusMessage: true,
      },
    }),
    prisma.platformGithubRepo.findMany({
      where: { platformId: id },
      orderBy: [{ owner: "asc" }, { repo: "asc" }],
      select: { id: true, owner: true, repo: true },
    }),
    prisma.platformFaq.count({ where: { platformId: id } }),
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
        <div className="space-y-2">
          <label className="text-sm font-medium">Name</label>
          <Input name="name" defaultValue={platform.name} required />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Slug</label>
          <Input name="slug" defaultValue={platform.slug} required />
        </div>
        <PlatformDescriptionField
          defaultValue={platform.description ?? ""}
          placeholder="Internal portal for support and customer success."
        />
        <div className="space-y-2">
          <label className="text-sm font-medium">User guide URL (optional)</label>
          <Input
            name="userGuideUrl"
            type="url"
            defaultValue={platform.userGuideUrl ?? ""}
            placeholder="https://docs.example.com/guide.pdf"
          />
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Used for the platform's user guide button and redirect.
          </p>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Service status</label>
          <Select name="serviceStatus" defaultValue={platform.serviceStatus}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              {PLATFORM_SERVICE_STATUS_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Displays at the top of the platform page when not operational.
          </p>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Status message (optional)</label>
          <Textarea
            name="serviceStatusMessage"
            defaultValue={platform.serviceStatusMessage ?? ""}
            placeholder="We are investigating elevated error rates."
          />
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Shown alongside the status banner.
          </p>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Color (optional)</label>
          <Input name="color" defaultValue={platform.color ?? ""} />
        </div>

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

