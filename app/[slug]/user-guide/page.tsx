import { notFound, redirect } from "next/navigation";

import { getPlatformBySlug } from "@/lib/platforms/queries";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "User Guide",
};

export default async function PlatformUserGuidePage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;

  const platform = await getPlatformBySlug(slug, { userGuideUrl: true });

  if (!platform?.userGuideUrl) notFound();

  redirect(platform.userGuideUrl);
}
