import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ticketsTable } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!Number.isFinite(id) || id <= 0)
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
  if (!ticket) return NextResponse.json({ error: "Chamado não encontrado" }, { status: 404 });

  const active = await db.select().from(ticketsTable);
  const activePending = active.filter((t) => t.status === "pending");
  const totalActive = active.filter((t) => t.status === "pending" || t.status === "in_progress").length;

  let position = 0;
  let totalAhead = 0;
  if (ticket.status === "pending") {
    const myTime = new Date(ticket.createdAt).getTime();
    totalAhead = activePending.filter((t) => {
      if (t.id === ticket.id) return false;
      const tt = new Date(t.createdAt).getTime();
      if (tt < myTime) return true;
      if (tt > myTime) return false;
      return t.id < ticket.id;
    }).length;
    position = totalAhead + 1;
  }

  return NextResponse.json({
    id: ticket.id,
    position,
    totalAhead,
    totalActive,
    status: ticket.status,
  });
}
