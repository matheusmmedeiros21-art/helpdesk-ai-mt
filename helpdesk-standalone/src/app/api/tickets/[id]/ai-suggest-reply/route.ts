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
  network: "Rede/Internet",
  software: "Sistema/Software",
  phone: "Telefonia",
  other: "Outros",
};

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: idStr } = await params;
  const id = Number(idStr);
  if (!Number.isFinite(id) || id <= 0)
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });

  const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
  if (!ticket) return NextResponse.json({ error: "Chamado não encontrado" }, { status: 404 });

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 400,
      temperature: 0.5,
      messages: [
        {
          role: "system",
          content: `Você é um técnico de TI escrevendo uma mensagem curta e amigável em PT-BR para o usuário.
Tom: profissional, próximo, direto. Trate por "você". Sem markdown. Máximo 4 frases.`,
        },
        {
          role: "user",
          content: `Nome: ${ticket.requesterName}
Categoria: ${CATEGORY_PT[ticket.category] ?? ticket.category}
Status: ${ticket.status}
Descrição: ${ticket.description}
${ticket.location ? `Local: ${ticket.location}` : ""}
${ticket.anydeskId ? `AnyDesk: ${ticket.anydeskId}` : ""}`,
        },
      ],
    });
    const reply = (completion.choices[0]?.message?.content ?? "").trim();
    return NextResponse.json({ ticketId: ticket.id, reply });
  } catch (err) {
    console.error("AI reply failed", err);
    return NextResponse.json({ error: "Falha ao gerar resposta" }, { status: 502 });
  }
}
