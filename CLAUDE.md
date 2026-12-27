# Porto Space Team 2026 (v2)

Next.js 16 (App Router, React 19, TypeScript, Tailwind v4, shadcn/ui). **Lê primeiro o `README.md`**: explica todas as funcionalidades, permissões, emails, base de dados e como publicar. Histórico de decisões em `docs/REBUILD.md`.

## Stack

- **DB**: Postgres (Neon) + Drizzle ORM (`db/schema.ts`, `db/index.ts`, migrações em `db/migrations`)
- **Auth**: better-auth (`lib/auth.ts`), roles em `lib/authz.ts`, sessão em `lib/session.ts`
- **i18n**: next-intl, `pt` (default) e `en`; mensagens em `messages/<locale>/<namespace>.json` (namespaces registados em `i18n/request.ts`)
- **Email**: Resend via `lib/email/send.ts` (único ponto de envio, com `email_log` e `dedupeKey`); copy/templates em `lib/email/messages.tsx`
- **Ficheiros**: Vercel Blob (`lib/storage.ts`). CVs/cartas em acesso privado, servidos por `/admin/file/...`
- **Cache**: `lib/data.ts` (unstable_cache + tags). Mutations do admin chamam `refresh(TAGS.x)` (`lib/refresh.ts`)

## Estrutura

- `app/[locale]/(site)/` site público (pt/en)
- `app/admin/` painel (só PT, fora do routing de locale): `(auth)` sign-in/register…, `(panel)` páginas, `_actions` server actions
- `components/ui` shadcn (restilizado), `components/site` site, `components/shared`
- `lib/inventory/` domínio do inventário INVENTARIUS (tabelas `inv_*`; README no topo de `lib/inventory/index.ts`), actions em `app/inventory/_actions`, role `inventory` só vê `/inventory`
- `docs/REBUILD.md` plano, problemas→soluções, checklist de DNS/entregabilidade

## Regras

- `main` = produção; trabalha-se em `rebuild/v2` (preview). Nunca fazer merge nem mexer em produção sem pedido explícito.
- O repositório é público: nada de segredos nem dados pessoais em código, docs ou commits.
- Ao mudar uma funcionalidade, atualizar o `README.md`. Ao criar/alterar uma action do admin, atualizar `lib/mcp/admin-actions.ts` e `lib/mcp/admin-docs.generated.ts`.
- Site público: escrever sempre "Rocket", nunca "foguete"/"foguetão" (conteúdo interno pode).

- **Não correr dev server nem build** a menos que o utilizador peça. Verificar com `bunx tsc --noEmit` e `bunx eslint`.
- Toda a server action do admin começa com `requirePermission(...)`, valida com zod, devolve `{ok,...}` e chama `refresh(...)` se mexer em conteúdo público.
- Datas em UTC na BD; mostrar em `Europe/Lisbon`.
- Texto para o utilizador sempre em pt **e** en (site público).
- Design: branco/preto/vermelho PST/cinzento, cantos arredondados, suporta light e dark. Usar tokens (`bg-background`, `text-primary`…), classes `surface`, `eyebrow`, `container-pst`.

## Comandos

```bash
bun dev                 # já deve estar a correr
bun run db:generate     # gerar migração a partir do schema
bun run db:migrate      # aplicar migrações (precisa DATABASE_URL)
bun run db:seed         # dados iniciais
```

Variáveis de ambiente: ver `.env.example` (segredos ficam no Vercel).
