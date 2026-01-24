import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";

import { requireAdmin, requireSession } from "@/lib/authz";

type AuthMode = "session" | "admin" | "none";

type AnyZodSchema = z.ZodTypeAny;

type SessionForAuth<A extends AuthMode> = A extends "admin"
  ? Awaited<ReturnType<typeof requireAdmin>>
  : A extends "none"
    ? null
    : Awaited<ReturnType<typeof requireSession>>;

export type ServerActionContext<
  S extends AnyZodSchema | undefined,
  A extends AuthMode
> = {
  session: SessionForAuth<A>;
  input: S extends AnyZodSchema ? z.infer<S> : undefined;
};

type ActionResult =
  | void
  | {
      revalidatePaths?: string[];
      redirectTo?: string;
    };

type CreateServerActionOptions<
  S extends AnyZodSchema | undefined,
  Args extends unknown[],
  A extends AuthMode
> = {
  auth?: A;
  schema?: S;
  parse?: (...args: Args) => unknown;
  onInvalidRedirect?: string | ((...args: Args) => string);
  handler: (ctx: ServerActionContext<S, A>, ...args: Args) => Promise<ActionResult>;
  revalidatePaths?:
    | string[]
    | ((ctx: ServerActionContext<S, A>, ...args: Args) => string[]);
  redirectTo?: string | ((ctx: ServerActionContext<S, A>, ...args: Args) => string);
};

export function createServerAction<
  S extends AnyZodSchema | undefined,
  Args extends unknown[],
  A extends AuthMode = "session"
>(opts: CreateServerActionOptions<S, Args, A>) {
  return async (...args: Args) => {
    const session =
      (opts.auth === "admin"
        ? await requireAdmin()
        : opts.auth === "none"
          ? null
          : await requireSession()) as SessionForAuth<A>;

    let input: unknown = undefined;
    if (opts.schema) {
      const raw = opts.parse ? opts.parse(...args) : args[0];
      const parsed = opts.schema.safeParse(raw);
      if (!parsed.success) {
        const target =
          typeof opts.onInvalidRedirect === "function"
            ? opts.onInvalidRedirect(...args)
            : opts.onInvalidRedirect;
        redirect(target ?? "/");
      }
      input = parsed.data;
    }

    const ctx = { session, input } as ServerActionContext<S, A>;
    const result = await opts.handler(ctx, ...args);

    const fromOpts =
      typeof opts.revalidatePaths === "function"
        ? opts.revalidatePaths(ctx, ...args)
        : opts.revalidatePaths;
    const fromResult =
      typeof result === "object" && result && "revalidatePaths" in result
        ? (result.revalidatePaths ?? [])
        : [];

    const paths = [...(fromOpts ?? []), ...fromResult];
    if (paths.length > 0) {
      for (const path of new Set(paths)) {
        revalidatePath(path);
      }
    }

    const redirectFromOpts =
      typeof opts.redirectTo === "function"
        ? opts.redirectTo(ctx, ...args)
        : opts.redirectTo;
    const redirectFromResult =
      typeof result === "object" && result && "redirectTo" in result
        ? result.redirectTo
        : undefined;

    const redirectTarget = redirectFromResult ?? redirectFromOpts;
    if (redirectTarget) redirect(redirectTarget);
  };
}

