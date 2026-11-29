import { ConvexError } from "convex/values";

export type FailCode = "not_found" | "bad_request" | "conflict";

export function fail(code: FailCode, error: string, field?: string): never {
  throw new ConvexError(field ? { code, error, field } : { code, error });
}

export function replyOk() {
  return { ok: true as const, error: "" };
}

export async function caught(work: () => Promise<void>) {
  try {
    await work();
    return replyOk();
  } catch (error) {
    if (error instanceof ConvexError) {
      const data = error.data as { error?: string };
      return { ok: false as const, error: data.error ?? "Something went wrong." };
    }
    throw error;
  }
}
