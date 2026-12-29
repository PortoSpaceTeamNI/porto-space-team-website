import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { allowedEmailDomains, env, siteUrl } from "@/lib/env";
import { ANY_DOMAIN_ROLES } from "@/lib/authz";
import { sendEmail } from "@/lib/email/send";
import { passwordResetEmail, verificationEmail } from "@/lib/email/messages";

export const COOKIE_PREFIX = "pst";

/** O botão «Entrar com o Google» só existe com as duas variáveis (ver README, Inventário). */
export const googleEnabled = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Convite ativo (não aceite, não expirado) para este email, se existir. */
async function activeInvite(email: string) {
  const [inv] = await db
    .select()
    .from(schema.adminInvite)
    .where(
      and(
        eq(schema.adminInvite.email, email.toLowerCase()),
        isNull(schema.adminInvite.acceptedAt),
        gt(schema.adminInvite.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(schema.adminInvite.createdAt))
    .limit(1);
  return inv ?? null;
}

export const auth = betterAuth({
  baseURL: siteUrl(),
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [
    siteUrl(),
    "https://portospaceteam.pt",
    "https://www.portospaceteam.pt",
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.VERCEL_BRANCH_URL ? [`https://${process.env.VERCEL_BRANCH_URL}`] : []),
  ],
  database: drizzleAdapter(db, { provider: "pg", schema }),
  advanced: {
    cookiePrefix: COOKIE_PREFIX,
    useSecureCookies: process.env.NODE_ENV === "production",
    database: { generateId: () => crypto.randomUUID() },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path === "/sign-up/email") {
        const email = String(ctx.body?.email ?? "").toLowerCase();
        const domain = email.split("@")[1];
        const invite = await activeInvite(email);
        // O role «inventory» (convidado só pelo owner) pode ter qualquer domínio; os outros não.
        const anyDomain = !!invite && ANY_DOMAIN_ROLES.includes(invite.role);
        if (!domain || (!anyDomain && !allowedEmailDomains().includes(domain))) {
          throw new APIError("BAD_REQUEST", {
            message: `EMAIL_DOMAIN_NOT_ALLOWED:${allowedEmailDomains().join(",")}`,
          });
        }
        // Registo só por convite (exceto o owner inicial)
        const isOwner = email === env().OWNER_EMAIL?.toLowerCase();
        if (!isOwner && !invite) {
          throw new APIError("FORBIDDEN", { message: "INVITE_REQUIRED" });
        }
      }
      if (ctx.path === "/sign-in/email") {
        const email = String(ctx.body?.email ?? "").toLowerCase();
        const [found] = await db
          .select({ approvalStatus: schema.user.approvalStatus, verified: schema.user.emailVerified })
          .from(schema.user)
          .where(eq(schema.user.email, email))
          .limit(1);
        // só bloqueia por aprovação depois de verificado (o fluxo de verificação trata do resto)
        if (found?.verified && found.approvalStatus !== "APPROVED") {
          throw new APIError("FORBIDDEN", { message: "ACCOUNT_NOT_APPROVED" });
        }
      }
    }),
  },
  databaseHooks: {
    user: {
      create: {
        after: async (u) => {
          console.log("[auth] utilizador criado", u.id); // diagnóstico (só ids)
          await db
            .update(schema.adminInvite)
            .set({ acceptedAt: new Date() })
            .where(and(eq(schema.adminInvite.email, u.email.toLowerCase()), isNull(schema.adminInvite.acceptedAt)));
        },
        before: async (u, ctx) => {
          const owner = env().OWNER_EMAIL?.toLowerCase();
          // Só o registo com palavra-passe dá as funções do site. Tudo o resto é o botão do Google em /inventory,
          // aberto a qualquer conta: nunca recebe a função de um convite nem a de Superadmin.
          if (ctx?.path !== "/sign-up/email") {
            if (u.email.toLowerCase() === owner || (await activeInvite(u.email))) throw new APIError("FORBIDDEN", { message: "use_password" });
            if (!u.emailVerified) throw new APIError("FORBIDDEN", { message: "email_not_verified" });
            return { data: { ...u, name: u.name || u.email.split("@")[0], role: "google", approvalStatus: "APPROVED", approvedAt: new Date() } };
          }
          if (owner && u.email.toLowerCase() === owner) {
            return {
              data: { ...u, role: "owner", approvalStatus: "APPROVED", approvedAt: new Date() },
            };
          }
          const inv = await activeInvite(u.email);
          if (inv) {
            return {
              data: {
                ...u,
                role: inv.role,
                approvalStatus: "APPROVED",
                approvedBy: inv.invitedBy,
                approvedAt: new Date(),
              },
            };
          }
          return { data: u };
        },
      },
    },
    account: {
      create: {
        // do Google só interessa saber quem é: os tokens de acesso não se guardam
        before: async (a) => ({ data: a.providerId === "google" ? { ...a, accessToken: null, refreshToken: null, idToken: null } : a }),
      },
    },
  },
  socialProviders: googleEnabled()
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET!, prompt: "select_account" } }
    : {},
  account: {
    updateAccountOnSignIn: false,
    // um email que já tem conta no site entra com a palavra-passe, para o Google nunca abrir uma conta com mais acesso
    accountLinking: { enabled: false },
  },
  onAPIError: { errorURL: `${siteUrl()}/inventory/sign-in` },
  user: {
    additionalFields: {
      role: { type: "string", input: false, required: false, defaultValue: "member" },
      approvalStatus: { type: "string", input: false, required: false, defaultValue: "PENDING" },
      departmentId: { type: "string", input: true, required: false },
      approvedBy: { type: "string", input: false, required: false },
      approvedAt: { type: "date", input: false, required: false },
    },
  },
  emailAndPassword: {
    enabled: true,
    autoSignIn: false,
    requireEmailVerification: true,
    minPasswordLength: 8,
    maxPasswordLength: 64,
    resetPasswordTokenExpiresIn: 60 * 60, // 1h
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, token }) => {
      // better-auth responde sempre igual, exista ou não a conta (não revela quem tem conta)
      const url = `${siteUrl()}/admin/reset-password?token=${token}`;
      const msg = passwordResetEmail({ name: user.name, url });
      await sendEmail({ to: user.email, template: "password-reset", ...msg });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    expiresIn: 60 * 60 * 24, // 24h (o padrão, 1h, expirava antes de abrirem o email)
    sendOnSignIn: true, // tentar entrar sem verificar reenvia o email automaticamente
    autoSignInAfterVerification: false,
    sendVerificationEmail: async ({ user, token }) => {
      const inventoryOnly = (user as { role?: string }).role === "inventory";
      const url = `${siteUrl()}${inventoryOnly ? "/inventory" : "/admin"}/verify-email?token=${token}`;
      const msg = verificationEmail({ name: user.name, url });
      await sendEmail({
        to: user.email,
        template: "verification",
        ...msg,
        // sem dedupe: cada reenvio deve sair
      });
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
