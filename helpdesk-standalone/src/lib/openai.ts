import OpenAI from "openai";

declare global {
  // eslint-disable-next-line no-var
  var __openai: OpenAI | undefined;
}

export const openai =
  global.__openai ??
  new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

if (process.env.NODE_ENV !== "production") global.__openai = openai;
