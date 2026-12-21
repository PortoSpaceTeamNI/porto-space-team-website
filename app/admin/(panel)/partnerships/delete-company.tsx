"use client";

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { deleteCompany } from "../../_actions/partnerships";
import { useAction } from "../../_components/use-action";

export function DeleteCompanyDialog({ company, onClose, onDeleted }: { company: { id: string; name: string } | null; onClose: () => void; onDeleted?: () => void }) {
  const { run } = useAction();
  return (
    <AlertDialog open={!!company} onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Apagar {company?.name}?</AlertDialogTitle>
          <AlertDialogDescription>Apaga também as comunicações desta empresa. Tarefas e necessidades ficam sem empresa. Para manter o histórico, arquiva em vez de apagar.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-white hover:bg-destructive/90"
            onClick={() => company && run(() => deleteCompany(company.id), "Empresa apagada", () => onDeleted?.())}
          >
            Apagar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
