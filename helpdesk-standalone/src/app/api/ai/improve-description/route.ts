import { NextResponse } from "next/server";
import { z } from "zod";
import { openai } from "@/lib/openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Body = z.object({ text: z.string() });

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: body.error.message }, { status: 400 });
  const text = body.data.text.trim();
  if (text.length < 3) return NextResponse.json({ improved: text });

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_tokens: 400,
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content: `Reescreve descrições de chamados de TI em PT-BR. Corrige ortografia, mantém o sentido,
linguagem clara e objetiva, máx 3 frases. Responda APENAS o texto reescrito.`,
        },
        { role: "user", content: text },
      ],
    });
    const improved = (completion.choices[0]?.message?.content ?? "").trim().replace(/^["']|["']$/g, "");
    return NextResponse.json({ improved: improved || text });
  } catch (err) {
    console.error("AI improve failed", err);
    return NextResponse.json({ error: "Falha ao melhorar descrição" }, { status: 502 });
  }
}
