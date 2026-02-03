import Link from "next/link";

import { createPlatform } from "@/app/admin/platforms/actions";
import { requireAdmin } from "@/lib/authz";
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

export default async function NewPlatformPage(props: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { error } = await props.searchParams;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">New platform</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Platforms group feedback by internal tool/product.
        </p>
      </div>

      {error ? (
        <div className="rounded-md border border-zinc-200 bg-white p-4 text-sm text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
          {error === "conflict"
            ? "That slug is already in use."
            : "Please check the fields and try again."}
        </div>
      ) : null}

      <form action={createPlatform} className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-medium">Name</label>
          <Input name="name" placeholder="Customer Portal" required />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Slug</label>
          <Input name="slug" placeholder="customer-portal" required />
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Used in URLs. Must be kebab-case.
          </p>
        </div>
        <PlatformDescriptionField placeholder="Internal portal for support and customer success." />
        <div className="space-y-2">
          <label className="text-sm font-medium">User guide URL (optional)</label>
          <Input name="userGuideUrl" type="url" placeholder="https://docs.example.com/guide.pdf" />
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Used for the platform's user guide button and redirect.
          </p>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Service status</label>
          <Select name="serviceStatus" defaultValue="OPERATIONAL">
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
            placeholder="We are investigating elevated error rates."
          />
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Shown alongside the status banner.
          </p>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium">Color (optional)</label>
          <Input name="color" placeholder="#22c55e" />
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Hex color for small accent dot.
          </p>
        </div>

        <div className="flex gap-2">
          <Button type="submit">Create</Button>
          <Button asChild type="button" variant="secondary">
            <Link href="/admin/platforms">Cancel</Link>
          </Button>
        </div>
      </form>
    </div>
  );
}

