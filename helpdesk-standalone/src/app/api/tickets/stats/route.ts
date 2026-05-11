import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db, ticketsTable } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const tickets = await db.select().from(ticketsTable);
  const total = tickets.length;
  const pending = tickets.filter((t) => t.status === "pending").length;
  const inProgress = tickets.filter((t) => t.status === "in_progress").length;
  const done = tickets.filter((t) => t.status === "done").length;

  const cat: Record<string, number> = {};
  const pri: Record<string, number> = {};
  for (const t of tickets) {
    cat[t.category] = (cat[t.category] ?? 0) + 1;
    pri[t.priority] = (pri[t.priority] ?? 0) + 1;
  }

  const recentActivity = await db
    .select()
    .from(ticketsTable)
    .orderBy(desc(ticketsTable.updatedAt))
    .limit(5);

  return NextResponse.json({
    total,
    pending,
    inProgress,
    done,
    byCategory: Object.entries(cat).map(([category, count]) => ({ category, count })),
    byPriority: Object.entries(pri).map(([priority, count]) => ({ priority, count })),
    recentActivity,
  });
}
