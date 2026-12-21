"use client";

import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";

/**
 * Folha de ações: sobe do fundo no telemóvel e fica centrada e estreita no desktop.
 * O formulário vai em `children`; `onSubmit` corre ao submeter (Enter também).
 */
export function ActionSheet({
  open,
  onOpenChange,
  title,
  description,
  submitLabel,
  onSubmit,
  pending,
  disabled,
  destructive,
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: React.ReactNode;
  submitLabel: string;
  onSubmit: () => void;
  pending?: boolean;
  disabled?: boolean;
  destructive?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!pending && !disabled) onSubmit();
          }}
          className="flex flex-col gap-4"
        >
          <SheetHeader>
            <SheetTitle className="text-base">{title}</SheetTitle>
            {description && <SheetDescription className="text-sm">{description}</SheetDescription>}
          </SheetHeader>
          <div className="space-y-4 px-4 [&_label]:text-sm">{children}</div>
          <SheetFooter className="flex-row gap-2">
            <Button type="button" variant="outline" className="h-11 flex-1" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} className="h-11 flex-[2]" disabled={pending || disabled}>
              {pending && <Loader2 className="animate-spin" />} {submitLabel}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

/** Rótulo + campo (+ ajuda) em coluna. */
export function FormRow({ label, htmlFor, hint, children }: { label: string; htmlFor?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block font-medium">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
