import Link from "next/link";

import { requireAdmin } from "@/lib/authz";
import { AdminDashboard } from "./admin-dashboard";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  await requireAdmin();

  return <AdminDashboard />;
}
