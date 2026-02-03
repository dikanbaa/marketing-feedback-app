import { notFound, redirect } from "next/navigation";

import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function PlatformUserGuidePage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;

  const platform = await prisma.platform.findUnique({
    where: { slug },
    select: { userGuideUrl: true },
  });

  if (!platform?.userGuideUrl) notFound();

  redirect(platform.userGuideUrl);
}
