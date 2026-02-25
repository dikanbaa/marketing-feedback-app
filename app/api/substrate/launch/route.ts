import { NextResponse } from "next/server";

import { getSession } from "@/lib/authz";
import { prisma } from "@/lib/db";
import {
  substrateLaunchBodySchema,
  type SubstrateLaunchRequest,
  type SubstrateLaunchResponse,
} from "@/lib/substrate/types";

export async function POST(request: Request) {
  // 1. Auth check
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // 2. Validate request body
  const json = await request.json().catch(() => null);
  const parsed = substrateLaunchBodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const { feedbackId, repo, title, description } = parsed.data;

  // 3. Check env vars
  const substrateUrl = process.env.SUBSTRATE_URL;
  const substrateApiKey = process.env.SUBSTRATE_API_KEY;
  if (!substrateUrl || !substrateApiKey) {
    console.error("[substrate] SUBSTRATE_URL or SUBSTRATE_API_KEY not configured");
    return NextResponse.json(
      { error: "Substrate integration is not configured" },
      { status: 503 }
    );
  }

  // 4. Derive Substrate user_id
  const substrateUserId = session.user.email ?? session.user.id;

  // 5. Call Substrate API
  const substrateBody: SubstrateLaunchRequest = {
    user_id: substrateUserId,
    repo,
    title,
    description,
    source: "pulse",
    source_id: feedbackId,
  };

  let substrateData: SubstrateLaunchResponse;
  try {
    const response = await fetch(`${substrateUrl}/api/launch`, {
      method: "POST",
      headers: {
        "X-API-Key": substrateApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(substrateBody),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error");
      console.warn(
        `[substrate] launch failed: ${response.status} ${errorText}`
      );
      return NextResponse.json(
        { error: `Substrate API error (${response.status})` },
        { status: response.status >= 500 ? 502 : response.status }
      );
    }

    substrateData = (await response.json()) as SubstrateLaunchResponse;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error(`[substrate] fetch error: ${message}`);
    return NextResponse.json(
      { error: "Failed to connect to Substrate" },
      { status: 502 }
    );
  }

  // 6. Record the launch in Pulse's DB
  const launch = await prisma.substrateLaunch.create({
    data: {
      feedbackId,
      redirectUrl: substrateData.redirect_url,
      token: substrateData.token,
      launchedBy: session.user.email ?? session.user.id,
      substrateUserId,
    },
  });

  // 7. Return redirect URL and launch ID
  return NextResponse.json({
    redirectUrl: substrateData.redirect_url,
    launchId: launch.id,
  });
}
