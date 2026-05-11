import { NextResponse } from "next/server";
import { z } from "zod";
import { eq, asc } from "drizzle-orm";
import { db, ticketsTable } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CATEGORIES = ["computer", "printer", "network", "software", "phone", "other"] as const;
const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
const STATUSES = ["pending", "in_progress", "done"] as const;

const SCREENSHOT_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const SCREENSHOT_MAX = 12 * 1024 * 1024;

function validateScreenshot(v: unknown):
  | { ok: true; value: string | null }
  | { ok: false; error: string } {
  if (v === null || v === undefined || v === "") return { ok: true, value: null };
  if (typeof v !== "string") return { ok: false, error: "screenshotUrl inválido" };
  if (v.length > SCREENSHOT_MAX) return { ok: false, error: "Imagem muito grande" };
  if (!SCREENSHOT_RE.test(v)) return { ok: false, error: "screenshotUrl deve ser data URL (jpeg/png/webp)" };
  return { ok: true, value: v };
}

const CreateBody = z.object({
  requesterName: z.string().min(1).max(120),
  requesterEmail: z.string().email().nullish(),
  description: z.string().min(1).max(5000),
  category: z.enum(CATEGORIES),
  priority: z.enum(PRIORITIES).default("medium"),
  location: z.string().max(200).nullish(),
  anydeskId: z.string().max(40).nullish(),
  screenshotUrl: z.string().nullish(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const category = searchParams.get("category");
  let q = db.select().from(ticketsTable).$dynamic();
  if (status && status !== "all" && (STATUSES as readonly string[]).includes(status)) {
    q = q.where(eq(ticketsTable.status, status as (typeof STATUSES)[number]));
  }
  if (category && (CATEGORIES as readonly string[]).includes(category)) {
    q = q.where(eq(ticketsTable.category, category as (typeof CATEGORIES)[number]));
  }
  const tickets = await q.orderBy(asc(ticketsTable.createdAt));
  return NextResponse.json(tickets);
}

export async function POST(req: Request) {
  const json = await req.json();
  const parsed = CreateBody.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.message }, { status: 400 });

  const screenshot = validateScreenshot(parsed.data.screenshotUrl);
  if (!screenshot.ok) return NextResponse.json({ error: screenshot.error }, { status: 400 });

  const [ticket] = await db
    .insert(ticketsTable)
    .values({
      requesterName: parsed.data.requesterName,
      requesterEmail: parsed.data.requesterEmail ?? null,
      description: parsed.data.description,
      category: parsed.data.category,
      priority: parsed.data.priority,
      location: parsed.data.location ?? null,
      anydeskId: parsed.data.anydeskId ?? null,
      screenshotUrl: screenshot.value,
    })
    .returning();
  return NextResponse.json(ticket, { status: 201 });
}
