import { redirect } from "next/navigation";

import { requireAdmin } from "@/lib/authz";

export const dynamic = "force-dynamic";

export default async function AdminFeedbackListPage() {
  await requireAdmin();
  redirect("/platforms");
}
