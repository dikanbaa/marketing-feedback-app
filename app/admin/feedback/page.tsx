import { redirect } from "next/navigation";

import { requireAdmin } from "@/lib/authz";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin Feedback",
};

export default async function AdminFeedbackListPage() {
  await requireAdmin();
  redirect("/platforms");
}
