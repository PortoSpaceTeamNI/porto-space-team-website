/**
 * Entrar com o Google, contra a base de dados REAL de preview/dev e com o Google fingido. Desligado por omissão:
 *   INV_DB_TESTS=1 bun --env-file=.env.local test --preload ./db/bun-server-only.ts lib/google-sign-in
 * Só cria contas @example.invalid, que apaga no fim. Nunca envia emails.
 */
import { afterAll, beforeAll, describe, expect, mock, test } from "bun:test";

const enabled = process.env.INV_DB_TESTS === "1";
const d = enabled ? describe : describe.skip;

d("entrar com o Google", () => {
  const run = Date.now();
  const mail = (n: string) => `teste-${n}-${run}@example.invalid`;
  const base = "http://localhost:3000";
  let auth: typeof import("@/lib/auth").auth;
  let dbm: typeof import("@/db");
  let orm: typeof import("drizzle-orm");
  let profile = { id: "", email: "", name: "", emailVerified: true };
  let sent = 0;

  beforeAll(async () => {
    Object.assign(process.env, {
      BETTER_AUTH_URL: base, BETTER_AUTH_SECRET: "so-para-testes-so-para-testes-so-para-testes", RESEND_API_KEY: "x", EMAIL_FROM: "x@example.invalid",
      OWNER_EMAIL: mail("dono"), GOOGLE_CLIENT_ID: "teste", GOOGLE_CLIENT_SECRET: "teste",
    });
    delete process.env.VERCEL_ENV;
    delete process.env.VERCEL_URL;
    delete process.env.VERCEL_BRANCH_URL;
    mock.module("@/lib/email/send", () => ({ sendEmail: async () => (sent++, { ok: true }) }));
    dbm = await import("@/db");
    orm = await import("drizzle-orm");
    ({ auth } = await import("@/lib/auth"));
    const ctx = await auth.$context;
    const google = (ctx.socialProviders as unknown as { id: string; validateAuthorizationCode: unknown; getUserInfo: unknown }[]).find((p) => p.id === "google")!;
    google.validateAuthorizationCode = async () => ({ accessToken: "segredo-a", refreshToken: "segredo-r", idToken: "segredo-i", scopes: ["email"] });
    google.getUserInfo = async () => ({ user: { ...profile }, data: {} });
  });

  afterAll(async () => {
    if (!enabled) return;
    await dbm.db.delete(dbm.schema.user).where(orm.like(dbm.schema.user.email, `teste-%-${run}@example.invalid`));
    await dbm.db.delete(dbm.schema.adminInvite).where(orm.like(dbm.schema.adminInvite.email, `teste-%-${run}@example.invalid`));
  });

  const post = (path: string, body: object) =>
    auth.handler(new Request(`${base}/api/auth${path}`, { method: "POST", headers: { "content-type": "application/json", origin: base }, body: JSON.stringify(body) }));
  const cookies = (r: Response) => r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

  /** O caminho inteiro: botão → Google (fingido) → regresso ao site. */
  async function viaGoogle(email: string, over: Partial<typeof profile> = {}) {
    profile = { id: `g-${email}`, email, name: "Pessoa Teste", emailVerified: true, ...over };
    const start = await post("/sign-in/social", { provider: "google", callbackURL: "/inventory/items?low=1", errorCallbackURL: "/inventory/sign-in?next=%2Finventory" });
    const { url } = (await start.json()) as { url: string };
    const google = new URL(url);
    const back = await auth.handler(new Request(`${base}/api/auth/callback/google?code=x&state=${google.searchParams.get("state")}`, { headers: { cookie: cookies(start) } }));
    return { google, to: back.headers.get("location") ?? "", session: /session_token=[^;]+/.test(cookies(back)), cookie: cookies(back) };
  }
  const user = async (email: string) => (await dbm.db.select().from(dbm.schema.user).where(orm.eq(dbm.schema.user.email, email)))[0];

  test("qualquer conta entra, com a função google, volta à página e não guarda tokens", async () => {
    const email = mail("qualquer");
    const r = await viaGoogle(email);
    expect(r.google.hostname).toBe("accounts.google.com");
    expect(r.google.searchParams.get("redirect_uri")).toBe(`${base}/api/auth/callback/google`);
    expect(r.google.searchParams.get("prompt")).toBe("select_account");
    expect(r.to).toContain("/inventory/items?low=1");
    expect(r.session).toBe(true);
    const u = await user(email);
    expect([u.role, u.approvalStatus, u.name, u.emailVerified]).toEqual(["google", "APPROVED", "Pessoa Teste", true]);
    const [a] = await dbm.db.select().from(dbm.schema.account).where(orm.eq(dbm.schema.account.userId, u.id));
    expect([a.providerId, a.accessToken, a.refreshToken, a.idToken]).toEqual(["google", null, null, null]);
    const again = await viaGoogle(email); // segunda vez: a mesma conta
    expect(again.session).toBe(true);
    const [b] = await dbm.db.select().from(dbm.schema.account).where(orm.eq(dbm.schema.account.userId, u.id));
    expect([b.id, b.accessToken]).toEqual([a.id, null]);
  }, 60_000);

  test("um email com conta no site não entra pelo Google", async () => {
    const email = mail("admin");
    await dbm.db.insert(dbm.schema.user).values({ id: email, name: "Admin Teste", email, emailVerified: true, role: "admin", approvalStatus: "APPROVED" });
    const r = await viaGoogle(email);
    expect(r.session).toBe(false);
    expect(r.to).toContain("error=account_not_linked");
    expect(r.to).toContain("next=");
  }, 60_000);

  test("convites, Superadmin e emails por confirmar não passam pelo Google", async () => {
    const invited = mail("convidado");
    await dbm.db.insert(dbm.schema.adminInvite).values({ email: invited, role: "inventory", expiresAt: new Date(Date.now() + 3600_000) });
    for (const [email, over, error] of [[invited, {}, "use_password"], [mail("dono"), {}, "use_password"], [mail("falso"), { emailVerified: false }, "email_not_verified"]] as const) {
      const r = await viaGoogle(email, over);
      expect(r.session).toBe(false);
      expect(r.to).toContain(`error=${error}`);
      expect(await user(email)).toBe(undefined);
    }
  }, 60_000);

  test("o registo com convite continua a dar a função do convite", async () => {
    const invited = mail("convidado");
    const r = await post("/sign-up/email", { email: invited, name: "Convidado Teste", password: "uma-password-de-teste" });
    expect(r.status).toBe(200);
    expect((await user(invited)).role).toBe("inventory");
    expect(sent).toBe(1); // o email de confirmação (fingido)
    const no = await post("/sign-up/email", { email: mail("semconvite"), name: "X", password: "uma-password-de-teste" });
    expect(no.status).toBe(400);
  }, 60_000);
});
