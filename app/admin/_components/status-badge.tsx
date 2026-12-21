import type { ChoiceStatus } from "@/db/schema";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { STATUS_LABEL, STATUS_STYLE } from "../_lib/labels";

export function StatusBadge({ status, className }: { status: ChoiceStatus; className?: string }) {
  return <Badge className={cn("border-0", STATUS_STYLE[status], className)}>{STATUS_LABEL[status]}</Badge>;
}
