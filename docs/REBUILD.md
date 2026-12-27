# PST Website v2 — plano de reconstrução

> Documento histórico: plano e decisões do início da reconstrução. Para saber como o site funciona hoje, lê o [`README.md`](../README.md).

Branch: `rebuild/v2` (a `main`, antes `master`, continua a ser produção, intocada).
O deploy de preview do Vercel é gerado automaticamente por cada push desta branch.

## Decisões de stack

| Área | Antes | Agora | Porquê |
|---|---|---|---|
| Base de dados | MongoDB (conta inacessível) | **Postgres (Neon, via Vercel Marketplace) + Drizzle** | Os dados são relacionais (candidatura ↔ departamentos ↔ entrevistas). Integridade, migrações versionadas, sem conta extra: fica na conta Vercel |
| Ficheiros | Pinata/IPFS (conta inacessível) | **Vercel Blob** | Mesma conta Vercel. CVs/cartas em acesso privado (RGPD), imagens públicas |
| Email | Resend (6 instâncias espalhadas) | **Resend atrás de `lib/email`**, templates React Email, `email_log` | Um só ponto de envio, reenvio, rastreio, bons headers anti-spam |
| Auth | better-auth | **better-auth** (Drizzle adapter) + roles | Já era a escolha certa |
| i18n | Intlayer | **next-intl** + `messages/{en,pt}.json` | Mais simples, estável e tipado. Menos magia |
| UI | shadcn + Tailwind 4 | shadcn + Tailwind 4 + **motion**, novos tokens | Estética moderna, claro/escuro |
| Cache | Sem revalidação | **Tags + `revalidateTag`** nas server actions do admin | Editar um departamento atualiza o site sem redeploy |
| Segredos | Envoy (servidor do Deniz) | **Vercel Environment Variables** | A equipa fica independente |
| Admin | Dentro de `[locale]` | `/admin` (PT) | Só a equipa usa. Poupa duplicar traduções |

## Mapa dos problemas reportados → solução

| # | Problema | Solução |
|---|---|---|
| 1 | Ver departamento da candidatura | Tabela `application_department` (a causa raiz: o site antigo nunca guardava os departamentos) |
| 2 | Revalidar cache dos departamentos | `unstable_cache` com tags + `revalidateTag` em cada mutação do admin |
| 3 | Calendário cortado | Novo seletor de slots (dia + lista de horas), responsivo, sem overflow |
| 4 | Emails admin `@up.pt` e `@portospaceteam.pt` + reenviar verificação | `ALLOWED_EMAIL_DOMAINS` configurável; botão "Reenviar email" no login/registo |
| 5 | Tiers de admin | Roles `owner / admin / recruiter / editor / viewer` com matriz de permissões em `lib/authz.ts`, aplicada em todas as server actions e na UI |
| 6 | Arquivar candidaturas antigas | `archivedAt` + ciclos de recrutamento (`recruitment_cycle`) + separador "Arquivo" |
| 7 | Email sem departamentos / duplicado "em revisão" | Estados **por departamento**; um único email por evento, idempotente via `email_log` |
| 8 | Eliminar candidatura: perguntar se notifica | Diálogo com checkbox "Notificar candidato" (por defeito desligada) |
| 9 | Emails para spam / `up.pt` não recebe | Ver secção "Entregabilidade" (DNS + remetente + headers) |
| 10 | Atualizar patrocinadores, história, equipa, fotos | Conteúdo no admin (sponsors, timeline, equipa). **Conteúdo novo a fornecer por vocês** |
| 11 | Ordem de preferência dos departamentos | `application_department.preference` (1ª, 2ª, 3ª opção) com drag/ordenação no formulário |
| 12 | Agendar por departamento | `interview_slot.department_id`; a pessoa agenda uma entrevista por departamento convidado |
| 13 | Arquivar contactos | `contact.archivedAt` + separador "Arquivo" |

## Entregabilidade (o que fazer fora do código)

1. No Resend, verificar o domínio `portospaceteam.pt` (ou um subdomínio `mail.portospaceteam.pt`).
2. No Domínios.pt, adicionar os registos **SPF, DKIM** (os que o Resend dá) e **DMARC** (`v=DMARC1; p=none; rua=mailto:...` no início).
3. Garantir que existe **um só** registo SPF no domínio (dois = SPF inválido = spam).
4. Remetente: `Porto Space Team <no-reply@portospaceteam.pt>`, com `Reply-To` para uma caixa real.
5. A Universidade do Porto (Microsoft 365) põe em quarentena o que não tem DKIM+DMARC alinhados. Depois do passo 2, se continuar a falhar, pedir ao SI da U.Porto para libertar/permitir o domínio.
6. O código envia sempre HTML **e texto simples**, sem imagens pesadas, e a newsletter leva `List-Unsubscribe`.

## O que preciso de vocês (ações manuais)

- [ ] Projeto Vercel: ligar **Neon** (Storage → Neon) e criar um **Blob store**. Isto define `DATABASE_URL` e `BLOB_READ_WRITE_TOKEN`.
- [ ] Criar a API key do Resend (nova conta se necessário) e verificar o domínio.
- [ ] Definir env vars no Vercel (ver `.env.example`).
- [ ] Textos/fotos novos: patrocinadores (logos), história, equipa.
- [ ] Confirmar a cor PST exata (usei o vermelho do logo).

## Fases

1. **Fundação**: deps, schema, auth+roles, storage, email, i18n, design tokens, layout.
2. **Site público**: home, about, projects, competitions, sponsors, contact, newsletter, legal.
3. **Candidatura + entrevistas**: formulário, estado, agendamento por departamento.
4. **Admin**: dashboard, candidaturas, contactos, entrevistas, conteúdo, utilizadores, newsletter.
5. **Polimento**: SEO, a11y, performance, testes, migração de conteúdo, cut-over.
