import { NextResponse } from "next/server";
import { z } from "zod";
import { ne, desc } from "drizzle-orm";
import { db, ticketsTable } from "@/lib/db";
import { openai } from "@/lib/openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Body = z.object({
  description: z.string().min(1),
  category: z.string().nullish(),
});

function safeJson(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try { return JSON.parse(raw.trim()); } catch { return {}; }
}

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: body.error.message }, { status: 400 });

  const open = await db
    .select({
      id: ticketsTable.id,
      requesterName: ticketsTable.requesterName,
      description: ticketsTable.description,
      category: ticketsTable.category,
      status: ticketsTable.status,
      createdAt: ticketsTable.createdAt,
    })
    .from(ticketsTable)
    .where(ne(ticketsTable.status, "done"))
    .orderBy(desc(ticketsTable.createdAt))
    .limit(30);

  if (open.length === 0) return NextResponse.json({ matches: [] });

  const candidates = open.map((t) => ({
    id: t.id,
    category: t.category,
    description: t.description.slice(0, 280),
  }));

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 600,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `Detecta chamados duplicados. JSON: { "matches": [ { "ticketId": number, "score": 0..1, "reason": "frase curta" } ] }.
Inclua APENAS score >= 0.7. Máx 3 matches.`,
        },
        {
          role: "user",
          content: `Novo:
Categoria: ${body.data.category ?? "n/a"}
Descrição: ${body.data.description}

Em aberto:
${JSON.stringify(candidates, null, 2)}`,
        },
      ],
    });
    const parsed = safeJson(completion.choices[0]?.message?.content) as {
      matches?: Array<{ ticketId?: number; score?: number; reason?: string }>;
    };
    const raw = Array.isArray(parsed.matches) ? parsed.matches : [];
    const matches = raw
      .map((m) => {
        const t = open.find((tk) => tk.id === Number(m.ticketId));
        if (!t) return null;
        const score = Math.max(0, Math.min(1, Number(m.score) || 0));
        if (score < 0.7) return null;
        return {
          ticketId: t.id,
          requesterName: String(t.requesterName).trim().split(/\s+/)[0] ?? "",
          descriptionExcerpt: t.description.slice(0, 160),
          status: t.status,
          score,
          reason: String(m.reason ?? "").slice(0, 200),
        };
      })
      .filter((m): m is NonNullable<typeof m> => !!m)
      .slice(0, 3);
    return NextResponse.json({ matches });
  } catch (err) {
    console.error("AI duplicates failed", err);
    return NextResponse.json({ error: "Falha ao buscar duplicatas" }, { status: 502 });
  }
}
