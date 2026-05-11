import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, ticketsTable } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CATEGORIES = ["computer", "printer", "network", "software", "phone", "other"] as const;
const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
const STATUSES = ["pending", "in_progress", "done"] as const;

const SCREENSHOT_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const SCREENSHOT_MAX = 12 * 1024 * 1024;

const UpdateBody = z.object({
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  adminNotes: z.string().nullish(),
  requesterName: z.string().min(1).optional(),
  requesterEmail: z.string().email().nullish(),
  description: z.string().min(1).optional(),
  category: z.enum(CATEGORIES).optional(),
  location: z.string().nullish(),
  anydeskId: z.string().nullish(),
  screenshotUrl: z.string().nullish(),
});

function parseId(idStr: string): number | null {
  const n = Number(idStr);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = parseId(idStr);
  if (id === null) return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
  if (!ticket) return NextResponse.json({ error: "Chamado não encontrado" }, { status: 404 });
  return NextResponse.json(ticket);
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = parseId(idStr);
  if (id === null) return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  const body = await req.json();
  const parsed = UpdateBody.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.message }, { status: 400 });

  const data: Record<string, unknown> = { updatedAt: new Date() };
  for (const [k, v] of Object.entries(parsed.data)) if (v !== undefined) data[k] = v;

  if (typeof data.screenshotUrl === "string" && data.screenshotUrl !== "") {
    if ((data.screenshotUrl as string).length > SCREENSHOT_MAX)
      return NextResponse.json({ error: "Imagem muito grande" }, { status: 400 });
    if (!SCREENSHOT_RE.test(data.screenshotUrl as string))
      return NextResponse.json({ error: "screenshotUrl inválido" }, { status: 400 });
  } else if (data.screenshotUrl === "") {
    data.screenshotUrl = null;
  }

  const [ticket] = await db.update(ticketsTable).set(data).where(eq(ticketsTable.id, id)).returning();
  if (!ticket) return NextResponse.json({ error: "Chamado não encontrado" }, { status: 404 });
  return NextResponse.json(ticket);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = parseId(idStr);
  if (id === null) return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  const [ticket] = await db.delete(ticketsTable).where(eq(ticketsTable.id, id)).returning();
  if (!ticket) return NextResponse.json({ error: "Chamado não encontrado" }, { status: 404 });
  return new Response(null, { status: 204 });
}
