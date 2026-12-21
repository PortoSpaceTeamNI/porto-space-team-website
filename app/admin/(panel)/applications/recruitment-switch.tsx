"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { setRecruitmentOpen } from "../../_actions/settings";
import { useAction } from "../../_components/use-action";

/** Tick geral: candidaturas abertas/fechadas no site público. */
export function RecruitmentSwitch({ open, canWrite }: { open: boolean; canWrite: boolean }) {
  const { run, pending } = useAction();
  const [value, setValue] = useState(open);
  return (
    <label className="flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm">
      <Switch
        checked={value}
        disabled={!canWrite || pending}
        onCheckedChange={(v) => {
          setValue(v);
          run(() => setRecruitmentOpen(v), v ? "Candidaturas abertas" : "Candidaturas fechadas", undefined);
        }}
      />
      <span className="font-medium">{value ? "Candidaturas abertas" : "Candidaturas fechadas"}</span>
    </label>
  );
}
