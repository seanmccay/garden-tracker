import type { MutationCtx } from "./_generated/server";
import { fail } from "./fail";

export type Claim = { key?: string; id?: string };

export async function claim(ctx: MutationCtx, scope: string, key: string | undefined): Promise<Claim> {
  const trimmed = key?.trim() ?? "";
  if (trimmed === "") return {};
  if (trimmed.length > 200) fail("bad_request", "idempotencyKey must be at most 200 characters", "idempotencyKey");
  const row = await ctx.db
    .query("idempotency")
    .withIndex("by_scope_key", (q) => q.eq("scope", scope).eq("key", trimmed))
    .unique();
  return row ? { key: trimmed, id: row.id } : { key: trimmed };
}

export async function remember(ctx: MutationCtx, scope: string, key: string, id: string) {
  const row = await ctx.db
    .query("idempotency")
    .withIndex("by_scope_key", (q) => q.eq("scope", scope).eq("key", key))
    .unique();
  if (row) await ctx.db.patch(row._id, { id });
  else await ctx.db.insert("idempotency", { scope, key, id });
}
