import { redirect } from "next/navigation";

import { requireAdmin } from "@/lib/authz";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin",
};

export default async function AdminHomePage() {
  await requireAdmin();
  redirect("/admin/platforms");
}
