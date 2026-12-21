import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { allowedEmailDomains, env, siteUrl } from "@/lib/env";
import { sendEmail } from "@/lib/email/send";
import { verificationEmail } from "@/lib/email/messages";

export const COOKIE_PREFIX = "pst";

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
        if (!domain || !allowedEmailDomains().includes(domain)) {
          throw new APIError("BAD_REQUEST", {
            message: `EMAIL_DOMAIN_NOT_ALLOWED:${allowedEmailDomains().join(",")}`,
          });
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
          // diagnóstico (só ids, sem dados pessoais)
          console.log("[auth] utilizador criado", u.id);
        },
        before: async (u) => {
          const owner = env().OWNER_EMAIL?.toLowerCase();
          if (owner && u.email.toLowerCase() === owner) {
            return {
              data: { ...u, role: "owner", approvalStatus: "APPROVED", approvedAt: new Date() },
            };
          }
          return { data: u };
        },
      },
    },
  },
  user: {
    additionalFields: {
      role: { type: "string", input: false, required: false, defaultValue: "viewer" },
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
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true, // tentar entrar sem verificar reenvia o email automaticamente
    autoSignInAfterVerification: false,
    sendVerificationEmail: async ({ user, token }) => {
      const url = `${siteUrl()}/admin/verify-email?token=${token}`;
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
