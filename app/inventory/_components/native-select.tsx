import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * <select> nativo com o aspeto dos inputs (no telemóvel abre o seletor do sistema,
 * que é o mais rápido de usar). `options` plano ou com grupos.
 */
export type SelectOption = { value: string | number; label: string; disabled?: boolean };
export type SelectGroup = { label: string; options: SelectOption[] };

export function NativeSelect({
  options,
  groups,
  placeholder,
  className,
  ...props
}: Omit<React.ComponentProps<"select">, "children"> & { options?: SelectOption[]; groups?: SelectGroup[]; placeholder?: string }) {
  return (
    <div className="relative">
      <select
        {...props}
        className={cn(
          "h-11 w-full appearance-none rounded-xl border border-input bg-transparent pl-3.5 pr-9 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 md:h-10",
          className,
        )}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options?.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
        {groups?.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map((o) => (
              <option key={o.value} value={o.value} disabled={o.disabled}>
                {o.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
    </div>
  );
}
