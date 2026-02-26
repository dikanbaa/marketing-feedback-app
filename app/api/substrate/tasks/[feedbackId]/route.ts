import { NextResponse } from "next/server";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { describeSubstrateError } from "@/lib/substrate/errors";
import type {
  SubstrateTasksResponse,
  SubstrateTaskStatus,
} from "@/lib/substrate/types";

type RouteContext = { params: Promise<{ feedbackId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  // 1. Auth check - admin only
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { feedbackId } = await params;

  // 2. Look up SubstrateLaunch records to get substrateUserId
  const launches = await prisma.substrateLaunch.findMany({
    where: { feedbackId },
    orderBy: { launchedAt: "desc" },
  });

  if (launches.length === 0) {
    // No launches for this feedback → return empty task list
    return NextResponse.json({ tasks: [] });
  }

  // 3. Get substrateUserId from the first launch (all should have the same user)
  const substrateUserId = launches[0].substrateUserId;
  if (!substrateUserId) {
    // Launch exists but no substrateUserId yet → return empty list
    return NextResponse.json({ tasks: [] });
  }

  // 4. Check env vars
  const substrateUrl = process.env.SUBSTRATE_URL;
  const substrateApiKey = process.env.SUBSTRATE_API_KEY;
  if (!substrateUrl || !substrateApiKey) {
    console.error(
      "[substrate] SUBSTRATE_URL or SUBSTRATE_API_KEY not configured"
    );
    // Fall back to cached data if available
    const cachedTasks = launches
      .filter((l) => l.substrateTaskId)
      .map((l) => ({
        id: l.substrateTaskId!,
        task_key: null,
        goal: "",
        status: (l.taskStatus as SubstrateTaskStatus) || "pending",
        model: null,
        result: null,
        error: l.taskError || null,
        tool_calls_count: 0,
        retry_count: 0,
        conversation_id: null,
        current_activity: null,
        task_mode: "agent" as const,
        metadata: {
          source: "pulse",
          source_id: feedbackId,
          pr_url: l.taskPrUrl || undefined,
        },
        created_at: l.launchedAt.toISOString(),
        started_at: null,
        completed_at: l.taskUpdatedAt?.toISOString() || null,
      }));
    return NextResponse.json({ tasks: cachedTasks });
  }

  // 5. Call Substrate API to get task list
  const tasksUrl = `${substrateUrl}/api/swarm/tasks?user_id=${encodeURIComponent(
    substrateUserId
  )}&source=pulse&source_id=${encodeURIComponent(
    feedbackId
  )}&include_completed=true`;

  let tasksData: SubstrateTasksResponse;
  try {
    const response = await fetch(tasksUrl, {
      method: "GET",
      headers: {
        "X-API-Key": substrateApiKey,
      },
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error");
      console.warn(
        `[substrate] tasks fetch failed\n  url: ${tasksUrl}\n  status: ${response.status}\n  body: ${errorText}\n  feedbackId: ${feedbackId}`
      );

      const cachedTasks = launches
        .filter((l) => l.substrateTaskId)
        .map((l) => ({
          id: l.substrateTaskId!,
          task_key: null,
          goal: "",
          status: (l.taskStatus as SubstrateTaskStatus) || "pending",
          model: null,
          result: null,
          error: l.taskError || null,
          tool_calls_count: 0,
          retry_count: 0,
          conversation_id: null,
          current_activity: null,
          task_mode: "agent" as const,
          metadata: {
            source: "pulse",
            source_id: feedbackId,
            pr_url: l.taskPrUrl || undefined,
          },
          created_at: l.launchedAt.toISOString(),
          started_at: null,
          completed_at: l.taskUpdatedAt?.toISOString() || null,
        }));
      return NextResponse.json({ tasks: cachedTasks }, { status: 502 });
    }

    tasksData = (await response.json()) as SubstrateTasksResponse;
  } catch (err) {
    const detail = describeSubstrateError("tasks fetch", tasksUrl, err, { feedbackId });
    console.error(detail.log);

    const cachedTasks = launches
      .filter((l) => l.substrateTaskId)
      .map((l) => ({
        id: l.substrateTaskId!,
        task_key: null,
        goal: "",
        status: (l.taskStatus as SubstrateTaskStatus) || "pending",
        model: null,
        result: null,
        error: l.taskError || null,
        tool_calls_count: 0,
        retry_count: 0,
        conversation_id: null,
        current_activity: null,
        task_mode: "agent" as const,
        metadata: {
          source: "pulse",
          source_id: feedbackId,
          pr_url: l.taskPrUrl || undefined,
        },
        created_at: l.launchedAt.toISOString(),
        started_at: null,
        completed_at: l.taskUpdatedAt?.toISOString() || null,
      }));
    return NextResponse.json({ tasks: cachedTasks }, { status: 502 });
  }

  // 6. Update cached fields in SubstrateLaunch records
  for (const task of tasksData.tasks) {
    // Find matching launch by substrateTaskId or update first launch if none match
    let matchingLaunch = launches.find((l) => l.substrateTaskId === task.id);

    if (!matchingLaunch && launches.length > 0) {
      // If no launch has this task ID yet, assign to the first one
      matchingLaunch = launches[0];
    }

    if (matchingLaunch) {
      await prisma.substrateLaunch.update({
        where: { id: matchingLaunch.id },
        data: {
          substrateTaskId: task.id,
          taskStatus: task.status,
          taskPrUrl: task.metadata.pr_url || null,
          taskError: task.error || null,
          taskUpdatedAt: new Date(),
        },
      });
    }
  }

  // 7. Return tasks to the browser
  return NextResponse.json({ tasks: tasksData.tasks });
}
