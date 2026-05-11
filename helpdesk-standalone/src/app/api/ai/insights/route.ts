import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db, ticketsTable } from "@/lib/db";
import { openai } from "@/lib/openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function pickEnum<T extends readonly string[]>(v: unknown, allowed: T, fb: T[number]): T[number] {
  return (allowed as readonly string[]).includes(String(v)) ? (v as T[number]) : fb;
}
function safeJson(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try { return JSON.parse(raw.trim()); } catch { return {}; }
}

export async function GET() {
  const recent = await db
    .select({
      id: ticketsTable.id,
      requesterName: ticketsTable.requesterName,
      description: ticketsTable.description,
      category: ticketsTable.category,
      priority: ticketsTable.priority,
      status: ticketsTable.status,
      location: ticketsTable.location,
      createdAt: ticketsTable.createdAt,
    })
    .from(ticketsTable)
    .orderBy(desc(ticketsTable.createdAt))
    .limit(40);

  if (recent.length === 0)
    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      headline: "Sem chamados recentes para analisar.",
      items: [],
    });

  const compact = recent.map((t) => ({
    id: t.id,
    cat: t.category,
    pri: t.priority,
    st: t.status,
    loc: t.location ?? null,
    desc: t.description.slice(0, 160),
    at: t.createdAt instanceof Date ? t.createdAt.toISOString() : String(t.createdAt),
  }));

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 700,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `Analista de operações de TI. Responda JSON:
{ "headline": "uma linha (máx 90 chars)",
  "items": [ { "kind": "trend"|"alert"|"suggestion"|"summary", "title": "curto", "body": "1-2 frases", "ticketIds": [opcional] } ] }
Máx 4 items. Não invente IDs.`,
        },
        { role: "user", content: `Chamados recentes:\n${JSON.stringify(compact)}` },
      ],
    });
    const parsed = safeJson(completion.choices[0]?.message?.content) as {
      headline?: string;
      items?: Array<{ kind?: string; title?: string; body?: string; ticketIds?: unknown }>;
    };
    const allowedKinds = ["trend", "alert", "suggestion", "summary"] as const;
    const validIds = new Set(recent.map((t) => t.id));
    const items = (Array.isArray(parsed.items) ? parsed.items : [])
      .map((it) => ({
        kind: pickEnum(it.kind, allowedKinds, "summary"),
        title: String(it.title ?? "").slice(0, 100),
        body: String(it.body ?? "").slice(0, 400),
        ticketIds: Array.isArray(it.ticketIds)
          ? it.ticketIds.map(Number).filter((n) => Number.isFinite(n) && validIds.has(n)).slice(0, 8)
          : [],
      }))
      .filter((it) => it.title && it.body)
      .slice(0, 4);

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      headline: String(parsed.headline ?? "Resumo da operação").slice(0, 120),
      items,
    });
  } catch (err) {
    console.error("AI insights failed", err);
    return NextResponse.json({ error: "Falha ao gerar insights" }, { status: 502 });
  }
}
