"use client";

import { ExportFeedbackDialog } from "@/components/feedback/export-feedback-dialog";

interface AdminExportViewProps {
  platforms: { id: string; name: string; slug: string }[];
}

export function AdminExportView({ platforms }: AdminExportViewProps) {
  return (
    <div className="space-y-4">
      <ExportFeedbackDialog mode="admin" platforms={platforms} />
    </div>
  );
}
