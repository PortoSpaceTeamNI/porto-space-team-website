/**
 * INVENTARIUS no site da PST — módulo de domínio do inventário.
 *
 * Porta TypeScript de https://github.com/PortoSpaceTeamNI/INVENTARIUS (Go + SQLite)
 * para Postgres/Drizzle. A UI vive em /inventory (fase 2) e só chama:
 *   - server actions em `app/inventory/_actions/*.ts` (escrevem; guardadas por `requireInventory`);
 *   - leituras em `lib/inventory/queries.ts`.
 *
 * ── Estrutura (um ficheiro por assunto) ─────────────────────────────────────
 * PURO (sem base de dados; testado com `bun test`; seguro no cliente):
 *   codes.ts         códigos L12/I5/S40/A7 (parse/format, links de planta C3)
 *   quantity.ts      arredondar, estados de contagem, parseQuantity ("9+1", "~10", "+++")
 *   ownership.ts     dono equipa|projeto|departamento, canEdit/canRelease, Actor, projeto pelo slug
 *   departments.ts   "INVICTUS/Estruturas" → departamento (nomes pt/en, códigos, slugs)
 *   rules.ts         reservas e movimentos: planTake, planBorrow, planAdjust, planMove
 *   search.ts        pesquisa pt+en sem acentos, plurais, sinónimos (synonyms-data.ts)
 *   csv.ts           ler/escrever CSV
 *   import-plan.ts   validar linhas (parseImport) e planear o que escrever (planImport)
 *   export.ts        linhas → CSV reimportável
 *   tree.ts          árvores de sítios/categorias (caminho, ciclos, subárvore)
 *   maps.ts          validação de plantas; sala-pst-map.ts = planta inicial
 *   labels.ts        etiquetas em SVG (QR) — impressão = navegador
 *   gate.ts          o que cada um pode, e a mensagem quando não pode (QR, Google) · history-labels.ts textos do histórico
 *   errors.ts        InventoryError / ConflictError / ChangedError …
 * SERVIDOR (`server-only`, falam com a BD):
 *   sql.ts           helpers de SQL atómico e guardado (ver nota abaixo)
 *   context.ts       loadRefs (projetos/departamentos), loadActor
 *   repo.ts          leituras por id
 *   access.ts        quem está a ver (conta ou QR da sala) e esconder nomes · guest.ts  chave do QR
 *   history.ts       histórico com nome, email e tipo de conta (inv_log)
 *   ops-stock.ts     receber, tirar, devolver, mover, contar, abater, editar
 *   ops-assets.ts    criar, editar, emprestar, devolver unidades
 *   ops-reservations.ts  reservar, libertar
 *   ops-catalog.ts   artigos, sítios, categorias
 *   ops-maps.ts      plantas · ops-import.ts importação · ops-profile.ts departamentos da pessoa
 *   ops-print.ts     fila de etiquetas · print-agent.ts  ligação ao PC da sala (tools/print-agent) · queries.ts leituras para a UI
 *
 * ── Concorrência e auditoria ────────────────────────────────────────────────
 * O driver HTTP do Neon não tem transações interativas. Cada mutação de
 * stock/unidades/reservas é UMA instrução SQL com CTEs que alteram dados, com
 * guardas no WHERE (ex.: `quantity + delta >= 0`): ou muda a quantidade E escreve a
 * linha em `inv_movement`, ou nada acontece. Edições de formulários usam a coluna
 * `version` (concorrência otimista → ChangedError). A importação escreve tudo num
 * único `db.batch` com ids pré-alocados das sequências.
 * Limitação conhecida: duas reservas simultâneas do último stock podem ambas passar
 * (a soma reservada fica > quantidade; o "livre" nunca é negativo).
 *
 * ── Reservas com datas ──────────────────────────────────────────────────────
 * `starts_on` vazio = desde já. "Por cumprir" (isLive) inclui as futuras; "a decorrer"
 * (isActive) só as de hoje, e são essas que contam para o "livre". Ao tirar e ao
 * emprestar, as futuras também pedem confirmação (planUpcoming, planBorrow).
 *
 * ── Como acrescentar uma operação ───────────────────────────────────────────
 * 1. Regra pura (decisão, mensagens) em rules.ts + teste em rules.test.ts.
 * 2. Escrita atómica em ops-*.ts: ler estado → decidir com a regra → UMA instrução
 *    SQL (CTE) com guarda e INSERT em inv_movement (novo `kind`? acrescenta-o a
 *    `invMovementKindEnum` em db/schema.ts e gera a migração).
 * 3. Server action em app/inventory/_actions/<assunto>.ts:
 *    `inventoryAction("inventory:write" | "inventory:edit" | "inventory:remove" | "inventory:admin", async ({ actor, log }) => …)`
 *    com validação zod, e `log({ action, … })` para o histórico (ação nova → history-labels.ts). Leitura nova → queries.ts.
 *
 * ── Permissões (lib/authz.ts) ───────────────────────────────────────────────
 * inventory:read / inventory:write (movimentos) / inventory:edit (criar e editar) / inventory:remove (abater e apagar) — o role «inventory» só tem estas (e nada do /admin);
 * o role «google» não tem inventory:remove; inventory:history é só owner/admin; quem lê o QR só tem inventory:read;
 * inventory:admin (owner/admin) — editar/contar/abater tudo, sítios, categorias, plantas, importar.
 * Tirar, devolver, mover e emprestar: qualquer pessoa com write (o registo diz quem).
 */
export * from "./codes";
export * from "./errors";
export * from "./quantity";
export * from "./ownership";
export * from "./rules";
export * from "./search";
export * from "./tree";
export { parseCsv, toCsv } from "./csv";
export { parseOwner } from "./departments";
export { IMPORT_COLUMNS, parseImport, planImport } from "./import-plan";
export { exportCsv, EXPORT_HEADER } from "./export";
export { validateMap } from "./maps";
export { renderLabelSvg, renderCodeLabel, labelUrl } from "./labels";
