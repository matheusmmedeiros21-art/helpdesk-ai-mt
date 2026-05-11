import { NextResponse } from "next/server";
import { db, ticketsTable } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const all = await db.select().from(ticketsTable);

  const sortByQueue = (a: typeof all[number], b: typeof all[number]) => {
    const ta = new Date(a.createdAt).getTime();
    const tb = new Date(b.createdAt).getTime();
    if (ta !== tb) return ta - tb;
    return a.id - b.id;
  };

  const pendingSorted = all.filter((t) => t.status === "pending").sort(sortByQueue);
  const inProgress = all.filter((t) => t.status === "in_progress").sort(sortByQueue);

  const firstName = (full: string) => (full.trim().split(/\s+/)[0] ?? "").slice(0, 24);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const doneToday = all.filter(
    (t) => t.status === "done" && new Date(t.updatedAt) >= startOfToday,
  ).length;

  return NextResponse.json({
    pending: pendingSorted.map((t, i) => ({
      id: t.id,
      position: i + 1,
      status: t.status,
      category: t.category,
      firstName: firstName(t.requesterName),
      createdAt: t.createdAt,
    })),
    inProgress: inProgress.map((t) => ({
      id: t.id,
      position: 0,
      status: t.status,
      category: t.category,
      firstName: firstName(t.requesterName),
      createdAt: t.createdAt,
    })),
    totals: { pending: pendingSorted.length, inProgress: inProgress.length, doneToday },
  });
}
