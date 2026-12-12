import "server-only";
import { followUpItems } from "./followUpSource";
import type { Ctx } from "./context";
import { getMemberships } from "./queries";
import { whyMine } from "@/lib/domain/followUps";

/** Rail badge: my overdue follow-ups (all periods; closed periods have none open in practice). */
export async function overdueForMe(ctx: Ctx) {
  const today = new Date().toISOString().slice(0, 10);
  const [late, ms] = await Promise.all([
    followUpItems(ctx.org.id).then((xs) => xs.filter((f) => f.status !== "done" && f.dueOn < today)),
    getMemberships(ctx.org.id, ctx.me.id),
  ]);
  const units = [...new Set([...ms.map((m) => m.unitId), ...ctx.actor.leadOf])];
  return late.filter((f) => whyMine(f, ctx.me.id, units)).length;
}
