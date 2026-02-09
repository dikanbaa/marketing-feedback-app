import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";

export default function LeaderboardLoading() {
  return (
    <div className="space-y-4">
      {/* Page header */}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="h-9 w-44" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <Skeleton className="h-5 w-80" />
      </div>

      {/* Two-column grid */}
      <div className="grid gap-4 lg:grid-cols-[2.2fr,1fr]">
        {/* Left column — All-time leaders */}
        <Card className="relative gap-4 overflow-hidden border-muted/60 bg-card/80 py-4 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur dark:bg-card/60">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-fuchsia-500/50 to-sky-500/50" />
          <CardHeader className="space-y-2 px-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-1">
                <Skeleton className="h-6 w-32" />
                <Skeleton className="h-4 w-48" />
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>

            {/* Podium — 3 TiltCards */}
            <div className="grid gap-2 sm:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="rounded-xl border p-2.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-8 w-8 rounded-full" />
                      <div className="space-y-1">
                        <Skeleton className="h-3.5 w-20" />
                        <Skeleton className="h-3 w-14" />
                      </div>
                    </div>
                    <Skeleton className="h-5 w-8 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </CardHeader>

          <CardContent className="px-5">
            {/* Table */}
            <div className="rounded-2xl border border-muted/60 bg-background/40 backdrop-blur">
              <div className="max-h-[480px] overflow-auto">
                <table className="w-full text-[12px]">
                  <thead className="sticky top-0 z-10 bg-card/80 text-[10px] uppercase tracking-[0.2em] text-muted-foreground backdrop-blur">
                    <tr className="border-b border-muted/40">
                      <th className="px-3 py-1.5 text-left font-medium">
                        <Skeleton className="h-3 w-8" />
                      </th>
                      <th className="px-3 py-1.5 text-left font-medium">
                        <Skeleton className="h-3 w-20" />
                      </th>
                      <th className="px-3 py-1.5 text-right font-medium">
                        <Skeleton className="h-3 w-10" />
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 8 }, (_, i) => (
                      <tr
                        key={i}
                        className="border-b border-muted/40 last:border-b-0"
                      >
                        <td className="px-3 py-2">
                          <Skeleton className="h-6 w-6 rounded-full" />
                        </td>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-3">
                            <Skeleton className="h-7 w-7 rounded-full" />
                            <Skeleton className="h-3.5 w-24" />
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right">
                          <div className="flex flex-col items-end gap-0.5">
                            <Skeleton className="h-3.5 w-10" />
                            <Skeleton className="h-2 w-8" />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right column — Your badges */}
        <Card className="relative gap-4 overflow-hidden border-muted/60 bg-card/80 py-4 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur dark:bg-card/60">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-500/50 to-cyan-500/50" />
          <CardHeader className="space-y-2 px-5">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-5 w-10 rounded-full" />
            </div>
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </CardHeader>
          <CardContent className="space-y-3 px-5">
            {/* Points guide */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-border/60 bg-muted/20 px-3 py-2">
              <Skeleton className="h-3 w-16" />
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-5 w-20 rounded-full" />
              ))}
            </div>

            {/* Badge grid */}
            <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-2">
              {Array.from({ length: 6 }, (_, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-dashed p-2.5"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <Skeleton className="h-7 w-7 rounded-full" />
                      <Skeleton className="h-3 w-14" />
                    </div>
                    <Skeleton className="h-4 w-16 rounded-full" />
                  </div>
                  <Skeleton className="mt-1 h-2.5 w-full" />
                  <div className="mt-1.5 flex items-center gap-2">
                    <Skeleton className="h-0.5 flex-1 rounded-full" />
                    <Skeleton className="h-2.5 w-16" />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Badge showcase */}
      <Card className="relative gap-4 overflow-hidden border-muted/60 bg-card/80 py-4 shadow-[0_8px_30px_rgba(15,23,42,0.08)] backdrop-blur dark:bg-card/60">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-500/50 to-fuchsia-500/50" />
        <CardHeader className="space-y-1 px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-4 w-72" />
            </div>
            <Skeleton className="h-5 w-24 rounded-full" />
          </div>
        </CardHeader>
        <CardContent className="px-5">
          <div className="flex gap-3 overflow-x-auto py-2 pr-1">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="min-w-[250px] max-w-[320px] flex-1 rounded-xl border border-muted/50 bg-card/70 p-3"
              >
                <div className="space-y-3">
                  {/* User header */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-9 w-9 rounded-full" />
                      <div className="space-y-1">
                        <Skeleton className="h-3.5 w-20" />
                        <Skeleton className="h-3 w-14" />
                      </div>
                    </div>
                    <Skeleton className="h-5 w-8 rounded-full" />
                  </div>
                  {/* Badge count */}
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-2.5 w-16" />
                  </div>
                  {/* Badge grid (4 cols) */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {Array.from({ length: 8 }, (_, j) => (
                      <div
                        key={j}
                        className="flex items-center justify-center rounded-lg border border-dashed p-1.5"
                      >
                        <Skeleton className="h-8 w-8 rounded-full" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
