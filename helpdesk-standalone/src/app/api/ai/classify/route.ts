import { NextResponse } from "next/server";
import { z } from "zod";
import { openai } from "@/lib/openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CATEGORIES = ["computer", "printer", "network", "software", "phone", "other"] as const;
const PRIORITIES = ["low", "medium", "high", "urgent"] as const;

const Body = z.object({
  description: z.string().min(1),
  screenshotUrl: z.string().nullish(),
});

function pickEnum<T extends readonly string[]>(v: unknown, allowed: T, fb: T[number]): T[number] {
  return (allowed as readonly string[]).includes(String(v)) ? (v as T[number]) : fb;
}
function safeJson(raw: string | null | undefined) {
  if (!raw) return {} as Record<string, unknown>;
  try { return JSON.parse(raw.trim()); } catch { return {}; }
}

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json());
  if (!body.success) return NextResponse.json({ error: body.error.message }, { status: 400 });

  const userParts: Array<
    { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }
  > = [{ type: "text", text: `Descrição:\n${body.data.description}` }];
  if (body.data.screenshotUrl)
    userParts.push({ type: "image_url", image_url: { url: body.data.screenshotUrl } });

  try {
    const completion = await openai.chat.completions.create({
      model: body.data.screenshotUrl ? "gpt-4o" : "gpt-4o-mini",
      max_tokens: 400,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `Você classifica chamados de TI. Responda em JSON:
- category: [computer, printer, network, software, phone, other]
- priority: [low, medium, high, urgent]
- suggestedTitle: título curto PT-BR (máx 60 chars)
- reasoning: 1 frase PT-BR
APENAS JSON válido.`,
        },
        { role: "user", content: userParts as never },
      ],
    });
    const parsed = safeJson(completion.choices[0]?.message?.content) as Record<string, unknown>;
    return NextResponse.json({
      category: pickEnum(parsed.category, CATEGORIES, "other"),
      priority: pickEnum(parsed.priority, PRIORITIES, "medium"),
      suggestedTitle: String(parsed.suggestedTitle ?? "").slice(0, 80) || "Chamado de suporte",
      reasoning: String(parsed.reasoning ?? ""),
    });
  } catch (err) {
    console.error("AI classify failed", err);
    return NextResponse.json({ error: "Falha ao classificar com IA" }, { status: 502 });
  }
}
