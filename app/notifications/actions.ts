"use server";

import { z } from "zod";

import { prisma } from "@/lib/db";
import { createServerAction } from "@/lib/actions/create-server-action";

const notificationSchema = z.object({
  notificationId: z.string().min(1),
});

export const markNotificationRead = createServerAction({
  auth: "session",
  schema: notificationSchema,
  parse: (formData: FormData) => ({
    notificationId: String(formData.get("notificationId") ?? ""),
  }),
  onInvalidRedirect: (_input: z.infer<typeof notificationSchema>) => "/notifications",
  handler: async ({ session, input }) => {
    await prisma.notification.updateMany({
      where: { id: input.notificationId, userId: session.user.id },
      data: { readAt: new Date() },
    });

    return { revalidatePaths: ["/notifications"], redirectTo: "/notifications" };
  },
});

export const markAllNotificationsRead = createServerAction({
  auth: "session",
  handler: async ({ session }) => {
    await prisma.notification.updateMany({
      where: { userId: session.user.id, readAt: null },
      data: { readAt: new Date() },
    });

    return { revalidatePaths: ["/notifications"], redirectTo: "/notifications" };
  },
});
