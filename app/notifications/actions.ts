"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/authz";

const notificationSchema = z.object({
  notificationId: z.string().min(1),
});

export async function markNotificationRead(input: {
  notificationId: string;
}) {
  const session = await requireSession();
  const parsed = notificationSchema.safeParse(input);
  if (!parsed.success) redirect("/notifications");

  await prisma.notification.updateMany({
    where: { id: parsed.data.notificationId, userId: session.user.id },
    data: { readAt: new Date() },
  });

  revalidatePath("/notifications");
  redirect("/notifications");
}

export async function markAllNotificationsRead() {
  const session = await requireSession();

  await prisma.notification.updateMany({
    where: { userId: session.user.id, readAt: null },
    data: { readAt: new Date() },
  });

  revalidatePath("/notifications");
  redirect("/notifications");
}
