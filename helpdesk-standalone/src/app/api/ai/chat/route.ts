import { NextResponse } from "next/server";
import { z } from "zod";
import { openai } from "@/lib/openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Body = z.object({
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string(),
  })).min(1),
});

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: body.error.message }, { status: 400 });
  const messages = body.data.messages.slice(-12).map((m) => ({
    role: m.role,
    content: String(m.content).slice(0, 2000),
  }));

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 500,
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content: `Você é o assistente do HelpDesk interno (PT-BR). Ajuda com:
- Como abrir um chamado em /novo-chamado
- Como instalar e usar o AnyDesk (/anydesk)
- Como acompanhar a fila em /fila (atualiza a cada 5s)
- Problemas comuns de TI
Tom amigável, direto. Máx 4 frases.`,
        },
        ...messages,
      ],
    });
    return NextResponse.json({ reply: (completion.choices[0]?.message?.content ?? "").trim() });
  } catch (err) {
    console.error("AI chat failed", err);
    return NextResponse.json({ error: "Falha no chat" }, { status: 502 });
  }
}
