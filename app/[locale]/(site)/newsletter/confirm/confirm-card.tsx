"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, XCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { confirmByToken } from "../actions";

type Phase = "confirm" | "done" | "invalid" | "error";

export function ConfirmCard({ token }: { token: string | null }) {
  const t = useTranslations("newsletter.confirmPage");
  const [phase, setPhase] = useState<Phase>(token ? "confirm" : "invalid");
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      const res = await confirmByToken(token ?? "");
      setPhase(res.ok ? "done" : res.reason);
    });
  const ok = phase === "done";
  const failed = phase === "invalid" || phase === "error";
  return (
    <div className="surface mx-auto flex max-w-lg flex-col items-center px-6 py-12 text-center sm:px-10" role="status" aria-live="polite">
      {(ok || failed) && (
        <span className={`mb-5 grid size-14 place-items-center rounded-full ${ok ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"}`}>
          {ok ? <CheckCircle2 className="size-7" aria-hidden /> : <XCircle className="size-7" aria-hidden />}
        </span>
      )}
      <h1 className="text-2xl font-semibold tracking-tight">{phase === "confirm" ? t("confirmTitle") : ok ? t("doneTitle") : t("failTitle")}</h1>
      <p className="mt-2 text-muted-foreground">
        {phase === "confirm" && t("confirmBody")}
        {ok && t("doneBody")}
        {phase === "invalid" && t("invalid")}
        {phase === "error" && t("error")}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {phase === "confirm" && (
          <Button onClick={run} disabled={pending} size="lg">{pending ? t("working") : t("confirm")}</Button>
        )}
        <Button asChild variant={phase === "confirm" ? "outline" : "default"} size="lg"><Link href="/">{t("home")}</Link></Button>
      </div>
    </div>
  );
}
