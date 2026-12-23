"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function FormDialog({
  open,
  onClose,
  title,
  onSubmit,
  pending,
  children,
  wide,
  submitLabel = "Guardar",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  onSubmit: () => void;
  pending?: boolean;
  children: React.ReactNode;
  wide?: boolean;
  submitLabel?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={`max-h-[90dvh] overflow-y-auto ${wide ? "sm:max-w-2xl" : "sm:max-w-xl"}`}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          {children}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={pending}>{submitLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
