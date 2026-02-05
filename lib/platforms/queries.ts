import type { Platform, Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

export async function getPlatformsList(): Promise<Platform[]>;
export async function getPlatformsList<T extends Prisma.PlatformSelect>(
  select: T,
): Promise<Array<Prisma.PlatformGetPayload<{ select: T }>>>;
export async function getPlatformsList<T extends Prisma.PlatformSelect>(
  select?: T,
): Promise<Platform[] | Array<Prisma.PlatformGetPayload<{ select: T }>>> {
  if (select) {
    return prisma.platform.findMany({ select, orderBy: { name: "asc" } });
  }
  return prisma.platform.findMany({ orderBy: { name: "asc" } });
}

export async function getPlatformBySlug(slug: string): Promise<Platform | null>;
export async function getPlatformBySlug<T extends Prisma.PlatformSelect>(
  slug: string,
  select: T,
): Promise<Prisma.PlatformGetPayload<{ select: T }> | null>;
export async function getPlatformBySlug<T extends Prisma.PlatformSelect>(
  slug: string,
  select?: T,
): Promise<Platform | Prisma.PlatformGetPayload<{ select: T }> | null> {
  if (select) {
    return prisma.platform.findUnique({ where: { slug }, select });
  }
  return prisma.platform.findUnique({ where: { slug } });
}
