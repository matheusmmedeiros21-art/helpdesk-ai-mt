# HelpDesk — Suporte de TI (standalone)

App **Next.js 15** (App Router) com landing animada Apple-style, formulário público de chamados, fila ao vivo, dashboard administrativo e várias features de IA (OpenAI). Pronto para rodar local no VS Code e deploy 1-clique no **Vercel**.

## Stack

- Next.js 15 + React 19 (App Router)
- TypeScript + Tailwind CSS + shadcn/ui
- PostgreSQL + Drizzle ORM (pg)
- TanStack Query (React Query)
- OpenAI SDK (`gpt-4o` / `gpt-4o-mini`)
- Framer Motion

## Rotas

| Rota | O que é |
|---|---|
| `/` | Landing animada (CinematicShowcase + TicketFlow + WordsShowcase) |
| `/novo-chamado` | Formulário público com IA (melhorar texto, auto-classificar, detectar duplicatas) |
| `/anydesk` | Tutorial AnyDesk + chatbot FAQ |
| `/fila` | Fila pública em tempo real (refetch 5s) |
| `/admin` | Dashboard com auth via localStorage |

**Login admin:** `matheusfuza123` / `15224921` (definidos em `src/app/admin/page.tsx` — troque à vontade).

## Setup local (VS Code)

```bash
# 1. Instalar dependências
npm install

# 2. Criar arquivo .env.local
cp .env.example .env.local
# Edite .env.local e preencha:
#   DATABASE_URL=postgresql://...
#   OPENAI_API_KEY=sk-...

# 3. Criar tabelas no banco
npm run db:push

# 4. Rodar em desenvolvimento
npm run dev
# Abra http://localhost:3000
```

### Banco PostgreSQL grátis

Use qualquer Postgres. Recomendados (free tier):
- **[Neon](https://neon.tech)** — serverless, integra direto no Vercel
- **[Supabase](https://supabase.com)** — Postgres gerenciado
- **[Railway](https://railway.app)** — Postgres + deploy

Pegue a connection string (`postgresql://user:pass@host/db`) e cole em `DATABASE_URL`.

### OpenAI

1. Cria conta em [platform.openai.com](https://platform.openai.com)
2. Adiciona um billing limit (recomendado: $5–$10)
3. Cria uma API key e cola em `OPENAI_API_KEY`

## Deploy no Vercel

1. **Sobe pro GitHub:**
   ```bash
   git init
   git add .
   git commit -m "init"
   git branch -M main
   git remote add origin git@github.com:SEU_USER/helpdesk.git
   git push -u origin main
   ```

2. **Vercel:**
   - Vai em [vercel.com/new](https://vercel.com/new)
   - Importa o repo
   - Em **Environment Variables**, adiciona:
     - `DATABASE_URL`
     - `OPENAI_API_KEY`
   - Clica em **Deploy**

3. **Aplica o schema do banco** (uma vez):
   ```bash
   # Local, com .env.local apontando pro DB de produção:
   npm run db:push
   ```

Pronto — o app fica disponível em `https://seu-projeto.vercel.app`.

## Estrutura

```
src/
├── app/
│   ├── layout.tsx           # root + providers
│   ├── providers.tsx        # React Query + Theme + Tooltip
│   ├── globals.css          # design system Apple-style + dark mode
│   ├── page.tsx             # /
│   ├── novo-chamado/page.tsx
│   ├── anydesk/page.tsx
│   ├── fila/page.tsx
│   ├── admin/page.tsx
│   └── api/                 # serverless routes
│       ├── tickets/...
│       └── ai/...
├── components/
│   ├── ui/                  # shadcn/ui
│   ├── admin-dashboard.tsx
│   ├── ai-chat-widget.tsx
│   ├── theme-provider.tsx
│   └── theme-toggle.tsx
├── hooks/
│   ├── use-toast.ts
│   └── use-mobile.tsx
└── lib/
    ├── api.ts               # React Query hooks (cliente)
    ├── db.ts                # conexão Drizzle
    ├── schema.ts            # tabelas Postgres
    ├── openai.ts            # client OpenAI
    └── utils.ts             # cn()
```

## Custos OpenAI (estimativa)

Modelos usados:
- `gpt-4o-mini` — $0,15 / 1M input · $0,60 / 1M output (90% das chamadas)
- `gpt-4o` (vision) — $2,50 / 1M input · $10 / 1M output (só quando há print)

Uso típico (200 chamados/mês, admin ativo): **~$1–2/mês**.

## Comandos

| Comando | Descrição |
|---|---|
| `npm run dev` | Dev server (localhost:3000) |
| `npm run build` | Build de produção |
| `npm start` | Roda o build |
| `npm run db:push` | Aplica schema no Postgres |
| `npm run db:studio` | Abre Drizzle Studio (UI do banco) |

## Customização rápida

- **Cores / dark mode:** `src/app/globals.css` (tokens CSS)
- **Senha admin:** `src/app/admin/page.tsx` (constantes `ADMIN_USER` / `ADMIN_PASS`)
- **Prompts da IA:** `src/app/api/ai/*/route.ts` e `src/app/api/tickets/[id]/ai-*/route.ts`
- **Categorias / prioridades:** `src/lib/schema.ts` + reflita em `src/app/api/tickets/route.ts`

## Licença

Uso interno — todo o código é seu para alterar como quiser.
