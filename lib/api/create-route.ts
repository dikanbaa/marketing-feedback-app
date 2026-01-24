import { NextResponse } from "next/server";
import type { Session } from "next-auth";
import type { z } from "zod";

import { auth } from "@/auth";

type AuthedJsonHandlerInput<T> = {
  req: Request;
  input: T;
  session: Session;
};

type CreateAuthedJsonRouteOptions<S extends z.ZodTypeAny, R> = {
  schema: S;
  handler: (args: AuthedJsonHandlerInput<z.infer<S>>) => Promise<R | NextResponse>;
  onUnauthorized?: () => NextResponse;
  onInvalidBody?: () => NextResponse;
};

export function createAuthedJsonRoute<S extends z.ZodTypeAny, R>(
  opts: CreateAuthedJsonRouteOptions<S, R>
) {
  return async function POST(req: Request) {
    const session = await auth();
    if (!session?.user) {
      return (
        opts.onUnauthorized?.() ??
        NextResponse.json({ error: "unauthorized" }, { status: 401 })
      );
    }

    const json = await req.json().catch(() => null);
    const parsed = opts.schema.safeParse(json);
    if (!parsed.success) {
      return (
        opts.onInvalidBody?.() ??
        NextResponse.json({ error: "invalid_body" }, { status: 400 })
      );
    }

    const result = await opts.handler({ req, input: parsed.data, session });
    if (result instanceof NextResponse) return result;

    return NextResponse.json(result);
  };
}

