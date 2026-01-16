import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";

export async function getSession() {
  const session = await auth();
  if (!session?.user?.id) return session;

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  });

  if (!dbUser?.role || dbUser.role === session.user.role) return session;

  return {
    ...session,
    user: {
      ...session.user,
      role: dbUser.role,
    },
  };
}

export async function requireSession() {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireAdmin() {
  const session = await requireSession();
  if (session.user.role !== "ADMIN") redirect("/");
  return session;
}

