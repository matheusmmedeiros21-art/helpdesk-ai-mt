import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ticketsTable } from "@/lib/db";
import { openai } from "@/lib/openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CATEGORY_PT: Record<string, string> = {
  computer: "Computador",
  printer: "Impressora",
  network: "Rede",
  software: "Sistema/Software",
  phone: "Telefonia",
  other: "Outro",
};

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!Number.isFinite(id) || id <= 0)
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
  if (!ticket) return NextResponse.json({ error: "Chamado não encontrado" }, { status: 404 });

  const hasScreenshot = !!ticket.screenshotUrl;
  const userContext = [
    `Categoria informada: ${CATEGORY_PT[ticket.category] ?? ticket.category}`,
    `Solicitante: ${ticket.requesterName}`,
    ticket.location ? `Local: ${ticket.location}` : null,
    `Descrição do usuário: ${ticket.description}`,
  ].filter(Boolean).join("\n");

  const systemPrompt = `Você é um assistente técnico de TI experiente, fluente em português do Brasil.
Sua tarefa é analisar um chamado de suporte (descrição + opcional print de erro) e responder em JSON com:
- summary: 1 frase curta (máx 120 chars) descrevendo o problema em linguagem técnica
- diagnosis: 2 a 4 frases explicando a causa provável
- suggestedActions: 3 a 5 ações curtas e diretas que o técnico deve executar (em ordem). Cada item curto, imperativo, sem markdown.
- severity: "low" | "medium" | "high" | "urgent" baseado em impacto.
Responda APENAS com JSON válido.`;

  const userContent: Array<
    { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }
  > = [{ type: "text", text: userContext }];
  if (ticket.screenshotUrl) userContent.push({ type: "image_url", image_url: { url: ticket.screenshotUrl } });

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      max_tokens: 1200,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent as never },
      ],
    });
    const raw = completion.choices[0]?.message?.content?.trim() ?? "{}";
    let parsed: { summary?: string; diagnosis?: string; suggestedActions?: unknown; severity?: string };
    try { parsed = JSON.parse(raw); } catch { parsed = { summary: raw }; }
    const allowed = ["low", "medium", "high", "urgent"] as const;
    const severity = (allowed as readonly string[]).includes(String(parsed.severity))
      ? (parsed.severity as (typeof allowed)[number])
      : "medium";
    const suggestedActions = Array.isArray(parsed.suggestedActions)
      ? parsed.suggestedActions.map(String).filter((s) => s.trim().length > 0).slice(0, 6)
      : [];
    return NextResponse.json({
      ticketId: ticket.id,
      summary: String(parsed.summary ?? "").slice(0, 280),
      diagnosis: String(parsed.diagnosis ?? ""),
      suggestedActions,
      severity,
      hasScreenshot,
    });
  } catch (err) {
    console.error("AI summary failed", err);
    return NextResponse.json({ error: "Falha ao gerar resumo com IA" }, { status: 502 });
  }
}
