# Porto Space Team — site, painel e inventário

Site oficial da [Porto Space Team](https://portospaceteam.pt), a equipa de estudantes da FEUP / Universidade do Porto que desenvolve Rockets (INVICTUS) e nanossatélites (ICARUS).

Este documento explica **o que o site faz e como funciona por dentro**. Serve para quem pega no projeto pela primeira vez e para dar de contexto a um LLM (Claude, ChatGPT, Copilot…): basta colar este ficheiro.

> **O repositório é público.** Nunca escrevas aqui, no código ou nos commits: palavras-passe, tokens, o link do QR do inventário, ou dados pessoais de candidatos, membros e contactos de empresas.

## Índice

1. [Resumo em um minuto](#1-resumo-em-um-minuto)
2. [Começar a trabalhar](#2-começar-a-trabalhar)
3. [Tecnologia](#3-tecnologia)
4. [Site público](#4-site-público)
5. [Painel de administração](#5-painel-de-administração)
6. [Dashboard de parcerias](#6-dashboard-de-parcerias)
7. [Inventário](#7-inventário)
8. [Contas, funções e permissões](#8-contas-funções-e-permissões)
9. [Emails](#9-emails)
10. [Ficheiros](#10-ficheiros)
11. [Ligação a assistentes (MCP)](#11-ligação-a-assistentes-mcp)
12. [Como o código está organizado](#12-como-o-código-está-organizado)
13. [Base de dados](#13-base-de-dados)
14. [Regras do projeto](#14-regras-do-projeto)
15. [Receitas: como fazer…](#15-receitas-como-fazer)
16. [Variáveis de ambiente](#16-variáveis-de-ambiente)
17. [Publicar](#17-publicar)
18. [Problemas conhecidos e armadilhas](#18-problemas-conhecidos-e-armadilhas)

---

## 1. Resumo em um minuto

É **uma só aplicação Next.js** com três áreas:

| Área | Endereço | Para quem | Língua |
|---|---|---|---|
| **Site público** | `/pt`, `/en` | visitantes, candidatos, patrocinadores | PT e EN |
| **Painel** | `/admin` | equipa, com conta | só PT |
| **Inventário** | `/inventory` | equipa, com conta; qualquer pessoa com Google; QR da sala só para ver | só PT |

Quase todo o conteúdo do site público edita-se no painel, **sem mexer em código e sem novo deploy**. Os dados estão em Postgres (Neon), os ficheiros no Vercel Blob e os emails saem pelo Resend. O alojamento é na Vercel.

## 2. Começar a trabalhar

Precisas de [Bun](https://bun.sh) e de acesso ao projeto na Vercel.

```bash
bun install
vercel link                  # escolher o projeto porto-space-team-2026
vercel env pull .env.local   # variáveis de Development (nunca fazer commit)
bun dev                      # http://localhost:3000
```

Confirma no `.env.local` se tens tudo o que está em [Variáveis de ambiente](#16-variáveis-de-ambiente): as que só existirem em Preview têm de ser postas à mão.

> **Atenção:** confirma para que base de dados apontas. A de desenvolvimento pode ser a mesma do preview (e, no futuro, da produção), com **dados reais**.

| Comando | O que faz |
|---|---|
| `bun dev` | servidor de desenvolvimento |
| `bunx tsc --noEmit` | verificar tipos |
| `bunx eslint app lib` | lint |
| `bun test` | testes (interviews e inventory; os de integração com a BD são ignorados por omissão) |
| `INV_DB_TESTS=1 bun --env-file=.env.local test --preload ./db/bun-server-only.ts lib/inventory/db.integration` | testes do inventário na base de dados; criam artigos «TESTE» e apagam-nos |
| o mesmo, com `lib/inventory/access.integration` ou `lib/google-sign-in` | acessos e histórico; entrada com o Google (fingido). Corre cada ficheiro à parte |
| `bun run db:generate` | criar uma migração a partir de `db/schema.ts` |
| `bun run db:migrate` | aplicar migrações |
| `bun run db:studio` | ver a base de dados |
| `bun run db:seed` | conteúdo de arranque (pode correr-se mais do que uma vez) |

Antes de cada commit: tipos, lint e testes têm de passar.

## 3. Tecnologia

| Peça | Escolha |
|---|---|
| Framework | Next.js 16 (App Router, Server Components, Server Actions), React 19 com React Compiler, TypeScript |
| Estilo | Tailwind CSS 4, componentes shadcn/ui adaptados, tema claro e escuro |
| Base de dados | Postgres no Neon, com Drizzle ORM (driver HTTP) |
| Autenticação | better-auth (email e palavra-passe) |
| Línguas | next-intl (`pt` por omissão, `en`) |
| Email | Resend + React Email |
| Ficheiros | Vercel Blob (público e privado) |
| Validação | zod |
| Gráficos | recharts |
| Alojamento | Vercel (deploys, cron, DNS) |

O site não usa nenhuma API de IA. A única ligação a IA é o [servidor MCP](#11-ligação-a-assistentes-mcp), que deixa um assistente externo usar o painel.

## 4. Site público

Todos os endereços têm a língua à frente (`/pt/...`, `/en/...`).

| Página | O que mostra | De onde vem |
|---|---|---|
| `/` | fotos (uma fixa ou várias a passar) e título, contagem decrescente, quem somos, departamentos, projetos, patrocinadores | várias secções do painel |
| `/about` ("Quem somos") | missão, números, cronologia da equipa | História, Definições |
| `/projects`, `/projects/[slug]` | projetos, equipas técnicas, galerias | Projetos |
| `/competitions` | competições futuras e passadas | Competições |
| `/events` | feiras, workshops, bootcamps | Eventos |
| `/sponsors` | patrocinadores do ano letivo escolhido, por tier | Patrocinadores |
| `/newsletter`, `/newsletter/archive` | subscrição e edições em PDF | Newsletter |
| `/contact` | formulário de contacto | Contactos |
| `/apply` | candidatura e consulta do estado | Candidaturas, Formulário |
| `/privacy`, `/terms` | páginas legais | Definições |

### Candidaturas (`/apply`)

1. O candidato preenche o formulário e ordena até **3 departamentos** por preferência.
2. Recebe um email com uma **referência** (`APP-…`). Com ela e o email consulta o estado na mesma página, sem criar conta.
3. **Cada departamento avalia à parte**: `nova → em análise → entrevista → aceite / recusada`.
4. Se for chamado para entrevista, escolhe um horário livre desse departamento. O site cria uma sala Jitsi e deixa adicionar ao calendário.
5. Só se marca com pelo menos 1 h de antecedência, e só se remarca ou cancela até 24 h antes.

Com as candidaturas fechadas, a página diz isso, mas quem já se candidatou continua a poder ver o estado através do link que recebeu por email (`/apply?ref=…`). O servidor também recusa envios. Os campos do formulário editam-se no painel.

### Contagem decrescente

Aparece só nas competições e nos eventos que tenham a data de contagem preenchida. A página inicial mostra a da competição mais próxima. Sem data, não há contador.

### Newsletter

- **Dupla confirmação:** quem subscreve no site só recebe edições depois de confirmar por email.
- **Cancelar:** pelo botão do cliente de email (cabeçalho `List-Unsubscribe`), pelos links dos emails de confirmação e boas-vindas, ou pelo painel.
- As edições são numeradas (#1, #2…) e agrupadas por ano letivo.

### Proteções

Contacto, newsletter e candidaturas têm limite de pedidos por IP e um campo escondido contra bots. Os previews não são indexados pelos motores de busca.

## 5. Painel de administração

Cada pessoa só vê as secções a que tem [acesso](#8-contas-funções-e-permissões).

| Secção | O que se faz |
|---|---|
| **Painel** | métricas: candidaturas, newsletter, contactos, emails, inventário |
| **Candidaturas** | lista, quadro por fases, ficha com CV e notas, vagas e textos por departamento, ciclos de recrutamento, arquivo |
| **Formulário** | campos da candidatura: criar, ordenar, tornar obrigatórios, esconder |
| **Entrevistas** | horários por departamento, criação em massa, copiar uma semana, libertar marcações |
| **Contactos** | mensagens recebidas, estado, arquivo |
| **Dashboard** | [parcerias e operações](#6-dashboard-de-parcerias) |
| **Inventário** | abre [`/inventory`](#7-inventário) |
| **Departamentos** | nome, sigla, texto curto, visibilidade |
| **Projetos** | textos, imagens, números e equipas técnicas de cada projeto |
| **Competições** / **Eventos** | criar, destacar, arquivar, contagem decrescente |
| **Patrocinadores** | ver abaixo |
| **História** | cronologia da página "Quem somos" |
| **Equipa** | membros por ano letivo, importação de Excel, fichas de associado |
| **Newsletter** | edições, subscritores, envios, arquivo |
| **Ficheiros** | biblioteca de ficheiros do site |
| **Emails** | tudo o que foi enviado, falhou ou está agendado; reenviar |
| **Notificações** | que caixas recebem cada aviso interno |
| **Utilizadores** | quem tem conta e com que função; convites, funções e remoção |
| **Definições** | textos do site, marca e contactos, números e fotos da página inicial, acesso dos membros, acesso ao inventário, impressora de etiquetas, MCP |

### Textos do site

Os textos fixos estão em `messages/pt/*.json` e `messages/en/*.json`. Em **Definições** podem ser alterados sem código: a alteração fica na base de dados e **sobrepõe-se** ao ficheiro. Se mudares um texto no JSON e nada acontecer, é porque há uma alteração guardada nas Definições; usa "Repor".

Um departamento tem dois textos: o **curto**, que aparece no site, e o **de candidatura**, mais longo, que só aparece em `/apply`.

### Patrocinadores

- **Por ano letivo.** Cada patrocinador pertence a um ano ("2026/27"). A **estrela** marca o único ano que o site mostra.
- **O ano à mostra não muda sozinho** em setembro: escolhe-se clicando na estrela.
- **Copiar de outro ano**, todos ou só alguns. São cópias independentes; quem já existe no destino é ignorado.
- **Tiers** (Diamond, Gold, Silver…): definem o tamanho do logótipo. Troca-se um patrocinador de tier arrastando-o ou na lista da linha dele.
- Os tiers são comuns a todos os anos, mas o olho diz se se usam **naquele** ano. Um tier sem patrocinadores visíveis nunca aparece no site.
- **Apagar um ano** pede confirmação e é definitivo. O ano que está no site não se pode apagar.

### Newsletter (envio)

- Criar uma edição publica-a no site, mas **não envia emails**. O envio é manual.
- Por omissão envia só a quem ainda não a recebeu. Também dá para escolher pessoas ou forçar um reenvio.
- Saem no máximo **90 por dia**; o resto fica em fila (ver [Emails](#9-emails)).
- Remover um ano letivo **arquiva** as edições. Só se apagam a partir de "Arquivadas".

## 6. Dashboard de parcerias

`/admin/partnerships`. É o CRM da equipa para empresas e patrocínios. **É interno** e independente da secção Patrocinadores: marcar uma empresa como parceira não a publica no site.

| Separador | O que tem |
|---|---|
| Início | as minhas tarefas, resumo e comunicações recentes |
| Comunicação | o que se falou com cada empresa (PST → Empresa, Empresa → PST) |
| Empresas | lista com filtros; a ficha junta apoios, contactos, contrapartidas, tarefas e histórico |
| Pipeline | visão geral, ou por projeto, arrastando cartões entre fases |
| Tarefas | com responsável, prazo, prioridade e estado |
| Necessidades | o que a equipa precisa, com valor, prazo e quem criou |
| Modelos de email | textos prontos, com campos como `{empresa}` |
| Marketing | parceiros confirmados |

**Conceitos:**

- **Apoio (`partner_sponsorship`)**: a relação de uma empresa com **um projeto**. No máximo um por empresa e projeto. Fases: prospeção, contactado, em conversa, proposta, negociação, parceiro, em pausa, perdido.
- **A empresa deriva dos apoios**: fase, valor garantido e próximo passo calculam-se a partir deles. Só se muda a fase da empresa diretamente quando ela não tem apoios.
- **Mudar a fase de um apoio** fica registado no histórico.
- **Responsáveis** escolhem-se entre os membros da página **Equipa**, por esta ordem: Operações, Marketing, Direção e depois os restantes. O servidor recusa outros nomes. Corrigir um nome em Equipa corrige-o também aqui.
- Projetos, departamentos e tiers do Dashboard estão em `site_setting`, na chave `partner_config`.

## 7. Inventário

`/inventory`. Aplicação pensada para o telemóvel, portada do projeto INVENTARIUS. Serve para saber o que existe, onde está e quem o tem.

- **Artigos** com stock por local; **unidades** individuais com código próprio, que se emprestam.
- **Movimentos:** receber, tirar, devolver, mover, contar, abater e emprestar. Cada um regista quem o fez.
- **Códigos e QR:** etiquetas imprimíveis e leitura pela câmara. O prefixo diz o tipo: `L` local, `I` artigo, `S` stock, `A` unidade.
- **Impressão de etiquetas:** na máquina da sala (Brother PT-E550W), a partir de qualquer telemóvel, ou pelo navegador. Ver abaixo.
- **Reservas** de parte de um lote ou de uma unidade, com datas de início e fim opcionais. Ver abaixo.
- **Plantas da sala, importação e exportação CSV.**
- **Pesquisa** em português e inglês, com sinónimos.

**Quem entra e o que pode:**

| Como entra | Ver | Tirar, devolver, mover, emprestar, reservar | Criar, receber, editar, contar | Abater, apagar | Histórico |
|---|---|---|---|---|---|
| QR da sala, sem conta | sim, sem nomes de pessoas | pede para entrar | pede para entrar | pede para entrar | não |
| Google, qualquer conta | sim, com o primeiro e o último nome de cada pessoa | sim | sim, no que é da equipa ou dos departamentos que escolher no perfil | não: explica que precisa de uma conta do site | não |
| Conta "Só inventário", Membro | sim | sim | sim, no que é da equipa ou do seu departamento | lotes: igual a editar; artigos e unidades: só Admin | não |
| Admin, Superadmin | sim | sim | sim | sim | sim |

- **QR da sala:** está em Definições → Acesso ao inventário, para descarregar e afixar. O link guarda a chave num cookie, sem criar sessão, e a chave confirma-se em cada pedido: gerar um novo ou desligar corta logo o acesso. O QR do preview abre o preview; o que se afixa descarrega-se no site final.
- **Google:** o botão só aparece com `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`. Cria uma conta com a função `google`, que nunca entra no painel. Um email que já tem conta no site, ou um convite por aceitar, não entra pelo Google: usa a palavra-passe. As regras estão em [`lib/auth.ts`](lib/auth.ts).
- **Histórico:** `/inventory/history`, só para Admin e Superadmin. Guarda cada ação com nome, email e tipo de conta (site, só inventário ou Google), e mantém-se mesmo que o artigo ou a conta sejam apagados (tabela `inv_log`). O que é anterior a 29/12/2026 foi recuperado dos movimentos, por isso não inclui edições nem artigos apagados.

**Criar as credenciais do Google** (uma vez, com uma conta da equipa), em [console.cloud.google.com](https://console.cloud.google.com):

1. Criar um projeto e, em *Google Auth Platform*, preencher o nome da aplicação e o email de contacto. Público: **External**. Depois, **Publish app**, senão só entram os utilizadores de teste. Não é preciso pedir mais permissões (*scopes*) do que as que já vêm.
2. *Clients* → *Create client* → **Web application**, com estes *Authorized redirect URIs*:
   - `https://portospaceteam.pt/api/auth/callback/google`
   - `https://porto-space-team-2026-git-rebuild-v2-porto-space-team.vercel.app/api/auth/callback/google` (preview)
3. Pôr o *Client ID* e o *Client secret* na Vercel, em `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`, e fazer um novo deploy.

**Reservas.** Fazem-se no lote ou na unidade; `/inventory/reservations` mostra todas, as que estão a decorrer e as próximas.

- Sem data de início, começam já. Sem data de fim, duram até alguém as libertar. Os dias são inclusivos.
- Uma unidade pode ter várias, desde que as datas não se cruzem. Num lote, o que conta é o máximo reservado ao mesmo tempo.
- **Avisam, mas não bloqueiam:** tirar ou emprestar o que está reservado, agora ou para mais tarde, pede confirmação e fica no histórico.
- Liberta quem a fez, o departamento ou projeto a que se destina, ou um admin.
- O CSV exportado não leva datas: só inclui as reservas que estão a decorrer.

**Imprimir na máquina da sala.** O site corre na Vercel e não chega à máquina por USB. Por isso, o PC da sala corre um programa pequeno, [`tools/print-agent`](tools/print-agent/README.md), que pergunta ao site de 10 em 10 segundos se há etiquetas na fila (`inv_print_job`), imprime-as e diz como correu. A chave dele cria-se em Definições → Impressora de etiquetas. Sem chave, a página Etiquetas só mostra a impressão pelo navegador. O QR das etiquetas aponta sempre para `portospaceteam.pt`, mesmo no preview.

Os detalhes técnicos estão no topo de [`lib/inventory/index.ts`](lib/inventory/index.ts).

## 8. Contas, funções e permissões

- **Só se cria conta com convite**, válido 7 dias. O email tem de ser de um domínio permitido (`@up.pt`, `@portospaceteam.pt`), exceto nas contas "Só inventário".
- É preciso confirmar o email. Há recuperação de palavra-passe por link, válido 1 hora.
- Quem se registar com o email em `OWNER_EMAIL` fica Superadmin.

| Função | No código | O que pode |
|---|---|---|
| Superadmin | `owner` | tudo; é o único que convida pessoas para o painel, muda funções e apaga candidaturas |
| Admin | `admin` | gere todo o conteúdo, vê todos os utilizadores e a função de cada um, convida contas "Só inventário" e remove contas de Membro |
| Membro | `member` | o que o Superadmin definir em **Definições → Acesso dos membros** (esconder, ver ou editar cada secção) |
| Só inventário | `inventory` | só `/inventory`, sem acesso ao painel |
| Google | `google` | só `/inventory`, adiciona e edita mas não remove; ganha-se ao entrar com o Google, não se convida nem se atribui |

As funções `recruiter`, `editor` e `viewer` são antigas: funcionam, mas já não se atribuem.

A matriz de permissões está em [`lib/authz.ts`](lib/authz.ts). **A segurança está no servidor**: cada ação verifica a permissão, e esconder botões é só conforto visual.

## 9. Emails

**Todos os emails passam por `sendEmail`** ([`lib/email/send.ts`](lib/email/send.ts)). Nunca chames o Resend diretamente.

- Os textos estão em `lib/email/messages.tsx`.
- Tudo fica em `email_log`. A `dedupeKey` evita enviar o mesmo aviso duas vezes.
- **Limite:** 100 emails em 24 horas (janela deslizante). Acima disso, os emails ficam em fila e não se perdem.
- **Newsletters** usam no máximo 90, para sobrarem 10 para o resto do site.

| Fila | Tabela | Prioridade |
|---|---|---|
| Emails do site | `email_outbox` | primeiro |
| Newsletters | `newsletter_queue` | depois |

As filas são despachadas pelo **cron diário** (`/api/cron/emails`, 9h UTC, só em produção e com `CRON_SECRET`) e pelo botão **Enviar agora**, em Emails → Agendados. A fila dos emails do site avança também quando sai outro email.

Os limites estão em [`lib/email/quota.ts`](lib/email/quota.ts). Se o plano do Resend mudar, muda-se aí.

## 10. Ficheiros

| Tipo | Onde fica | Quem vê |
|---|---|---|
| Imagens e PDFs do site | Blob público | toda a gente |
| CVs e cartas dos candidatos | Blob **privado** | quem pode ver candidaturas |
| Fichas de associado | Blob **privado** | quem pode editar a Equipa |

Os privados só se abrem por `/admin/file/...`, que verifica a sessão e a permissão em cada pedido. Na base de dados guarda-se o caminho, nunca um link público. Código em [`lib/storage.ts`](lib/storage.ts).

## 11. Ligação a assistentes (MCP)

`/api/mcp` é um servidor MCP que deixa um assistente (por exemplo o Claude) consultar e gerir o site.

- Liga-se e desliga-se em **Definições**, onde também se criam tokens pessoais. O token aparece uma só vez; na base de dados fica apenas o hash.
- O assistente tem **as mesmas permissões** da pessoa dona do token.
- As ações destrutivas exigem confirmação explícita.
- As ações disponíveis estão em `lib/mcp/admin-actions.ts` e a sua descrição em `lib/mcp/admin-docs.generated.ts`. Ao criar ou alterar uma ação do painel, atualiza os dois.

## 12. Como o código está organizado

```text
app/
  [locale]/(site)/     site público (pt/en)
  admin/(auth)/        entrar, registo, recuperar palavra-passe
  admin/(panel)/       páginas do painel, uma pasta por secção
  admin/_actions/      server actions do painel, um ficheiro por assunto
  admin/_components/   peças comuns do painel (diálogos, listas ordenáveis…)
  inventory/           aplicação do inventário, com _actions e _components próprios
  api/                 auth, cron, MCP, uploads, cancelar newsletter, impressão de etiquetas
components/            ui (shadcn), site, shared, form-fields
db/                    schema.ts, migrations/, seeds
i18n/                  configuração das línguas
lib/                   regras e acesso a dados
  authz.ts             funções e permissões
  auth.ts, session.ts  autenticação e sessão
  data.ts              leituras públicas com cache
  email/               envio, textos, filas e limites
  form-fields/         tipos de campo da candidatura
  interviews/          regras e horários de entrevistas
  inventory/           domínio do inventário
  mcp/                 ligação a assistentes
messages/{pt,en}/      textos do site, um ficheiro por área
tools/print-agent/     programa (Go) do PC da sala que imprime etiquetas; não corre na Vercel
proxy.ts               encaminhamento das línguas
```

### O caminho de uma alteração

```text
formulário no painel
  → server action (app/admin/_actions): verifica permissão → valida com zod → grava
  → refresh(TAGS.x) invalida a cache
  → a página pública mostra logo o novo conteúdo
```

As páginas públicas leem por `lib/data.ts`, com cache de 1 hora por *tag*. Quem altera a base de dados **por fora do painel** (script ou SQL) não invalida a cache: muda a constante `V` em `lib/data.ts` ou espera até 1 hora.

## 13. Base de dados

O esquema completo e comentado está em [`db/schema.ts`](db/schema.ts).

| Grupo | Tabelas |
|---|---|
| Contas | `user`, `session`, `account`, `verification`, `admin_invite`, `mcp_token` |
| Recrutamento | `recruitment_cycle`, `application`, `application_choice`, `application_answer`, `form_field`, `interview_slot` |
| Conteúdo | `department`, `project`, `competition`, `event`, `timeline_item`, `team_member`, `sponsor_category`, `sponsor` |
| Comunicação | `contact`, `newsletter`, `newsletter_subscriber`, `newsletter_queue`, `email_log`, `email_outbox` |
| Parcerias | `partner_company`, `partner_sponsorship`, `partner_contact`, `partner_counterpart`, `partner_communication`, `partner_task`, `partner_need`, `partner_email_template` |
| Inventário | tabelas `inv_*` (`inventory_item` e `inventory_loan` são antigas e já não se usam) |
| Sistema | `site_setting` (configurações chave/valor), `rate_limit` |

- **Textos nas duas línguas** guardam-se em JSON: `{ "pt": "…", "en": "…" }`.
- **Datas** em UTC na base de dados, mostradas na hora de Lisboa.
- **Dinheiro** em cêntimos (inteiros).
- **Anos letivos** no formato `"2026/27"`; começam em setembro.
- **Palavras-passe** só como hash, na tabela `account`.

O driver HTTP do Neon **não tem transações interativas**. Quando várias escritas têm de acontecer juntas, usa uma única instrução SQL ou `db.batch`.

## 14. Regras do projeto

1. **Texto público sempre em PT e EN.** O painel não deixa gravar só numa língua.
2. **Nos textos do site escreve-se "Rocket"**, nunca "foguete" nem "foguetão". Nos conteúdos internos não há problema.
3. Anglicismos já adotados, como "newsletter", não se traduzem.
4. **Todas as server actions do painel** verificam a permissão, validam com zod e devolvem `{ ok: true }` ou `{ ok: false, error }`.
5. **Arquivar em vez de apagar**, sempre que possível. Apagar pede confirmação.
6. **Aspeto:** branco, preto, cinzento e bordeaux da equipa (`#8C2D19`). Usa os *tokens* do tema (`bg-background`, `text-primary`), nunca cores soltas, e testa em claro, escuro e telemóvel.
7. **Nada vai para produção sem passar pelo preview.**

As instruções para assistentes de código estão em [`CLAUDE.md`](CLAUDE.md).

## 15. Receitas: como fazer…

**Mudar um texto do site** → Definições, no painel. Para mudar o texto de origem, edita `messages/pt` e `messages/en`.

**Acrescentar um campo a uma tabela**
1. Editar `db/schema.ts`.
2. `bun run db:generate` e rever o SQL. Se a coluna for obrigatória e já houver dados, preenche-os na própria migração.
3. `bun run db:migrate`.

**Criar uma secção no painel**
1. Página em `app/admin/(panel)/<secção>/page.tsx`, a começar por `requirePage("<permissão>")`.
2. Ações em `app/admin/_actions/<secção>.ts`, com `guarded("<permissão>", …)`.
3. Permissão em `lib/authz.ts` (e em `MEMBER_MODULES`, se os Membros a puderem ter).
4. Entrada no menu em `app/admin/_components/sidebar.tsx`.

**Criar um tipo de campo na candidatura** → um ficheiro em `lib/form-fields/types/`, registado em `registry.ts`. Não precisa de migração.

**Criar um aviso interno** → uma entrada em `NOTIFICATION_EVENTS` (`lib/notifications-shared.ts`).

**Começar um novo ano letivo**
1. Patrocinadores: adicionar o ano, copiar os que continuam e, quando estiver pronto, pôr a estrela.
2. Equipa e Newsletter: adicionar o ano.
3. Candidaturas: criar um ciclo novo e arquivar o anterior.

## 16. Variáveis de ambiente

Os valores estão na Vercel (Settings → Environment Variables). O modelo está em [`.env.example`](.env.example).

| Variável | Obrigatória | Para quê |
|---|---|---|
| `NEON_DATABASE_URL` | sim | base de dados. `PST_DATABASE_URL`, se existir, tem prioridade |
| `BETTER_AUTH_SECRET` | sim | assinar sessões |
| `BETTER_AUTH_URL` | em produção | endereço público, usado nos links dos emails |
| `RESEND_API_KEY` | sim | enviar emails |
| `EMAIL_FROM` | sim | remetente, num domínio verificado no Resend |
| `BLOB_READ_WRITE_TOKEN` | sim | ficheiros públicos |
| `BLOB_PRIVATE_READ_WRITE_TOKEN` | recomendada | ficheiros privados |
| `CRON_SECRET` | em produção | sem ela, o cron dos emails recusa correr |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | não | botão «Entrar com o Google» no inventário (secção 7) |
| `OWNER_EMAIL` | na primeira vez | quem fica Superadmin |
| `EMAIL_REPLY_TO`, `EMAIL_NOTIFY_TO` | não | respostas e avisos internos |
| `ALLOWED_EMAIL_DOMAINS` | não | domínios aceites no registo |

## 17. Publicar

| Branch | O que publica |
|---|---|
| `main` | **produção**. Cada alteração é publicada automaticamente |
| `rebuild/v2` e outras | preview, com endereço próprio na Vercel |

**Estado em dezembro de 2026:** esta versão vive em `rebuild/v2` e ainda não está em produção. A `main` tem o site antigo.

**Antes de publicar pela primeira vez:**

- [x] Variáveis em **Production** (29/12/2026): `PST_DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `BLOB_PRIVATE_READ_WRITE_TOKEN`, `OWNER_EMAIL`, `EMAIL_NOTIFY_TO`, `CRON_SECRET` e as duas do Google. Sem a primeira, o site novo tentaria usar a `DATABASE_URL` do site antigo (Mongo) e não arrancava.
- [ ] Confirmar as que já lá estão, vindas do site antigo: `BETTER_AUTH_URL` (tem de ser o endereço final), `BETTER_AUTH_SECRET`, `RESEND_API_KEY` e `EMAIL_FROM`.
- [x] A produção usa a mesma base de dados e os mesmos ficheiros do preview, por isso as migrações já estão aplicadas. Depois de publicar, o que se mudar no preview muda também no site.
- [ ] Confirmar o limite diário real do Resend.

Depois, abrir um Pull Request para `main` e fazer o merge. A seguir, confirmar que o cron aparece em Settings → Cron Jobs e testar entrada no painel, candidatura, contacto e recuperação de palavra-passe. No PC da sala, trocar o `PST_URL` do programa de etiquetas para o endereço de produção.

Depois de estar tudo bem, apagar as variáveis do site antigo: `DATABASE_URL`, `DB_NAME`, `PINATA_*`, `NEXT_PUBLIC_PINATA_GATEWAY_URL` e `NEXT_PUBLIC_APP_URL`.

**Se correr mal:** Vercel → Deployments → *Instant Rollback* repõe a versão anterior em segundos. Não desfaz alterações à base de dados.

**DNS e email:** o domínio está registado no Domínios.pt e o DNS é gerido na Vercel. SPF, DKIM e DMARC têm de estar corretos, senão os emails vão para spam.

## 18. Problemas conhecidos e armadilhas

- **Alterei um texto no código e o site não mudou:** há uma versão guardada em Definições. Ver [Textos do site](#textos-do-site).
- **Alterei a base de dados à mão e o site não mudou:** é a cache. Ver [O caminho de uma alteração](#o-caminho-de-uma-alteração).
- **Os emails não saem:** vê Emails → Agendados. Provavelmente foi atingido o limite diário.
- **O cron não corre no preview:** é normal, os crons da Vercel só correm em produção.
- **Migrações com `DROP COLUMN`:** aplica-as só depois de o novo código estar publicado, para a versão antiga não falhar entretanto.
- **Uploads:** a Vercel limita cada pedido a 4,5 MB, por isso CV e carta juntos não podem passar de cerca de 4,2 MB.
- **Reservas do inventário:** duas reservas simultâneas do último stock podem passar ambas.

---

Mais documentação: [`CLAUDE.md`](CLAUDE.md) (regras para assistentes de código) e [`docs/REBUILD.md`](docs/REBUILD.md) (histórico das decisões da reconstrução).
