/* eslint-disable @next/next/no-img-element */
const CHECKER = {
  backgroundColor: "#fff",
  backgroundImage: "conic-gradient(#e5e5e5 25%, transparent 0 50%, #e5e5e5 0 75%, transparent 0)",
  backgroundSize: "14px 14px",
} as const;

function Tile({ label, src, bg, className }: { label: string; src: string | null; bg: React.CSSProperties; className?: string }) {
  return (
    <figure className="min-w-0">
      <div className="flex h-20 items-center justify-center rounded-lg border p-3" style={bg}>
        {src ? <img src={src} alt="" className={`max-h-full max-w-full object-contain ${className ?? ""}`} /> : <span className="text-xs text-muted-foreground">—</span>}
      </div>
      <figcaption className="mt-1 truncate text-center text-[11px] text-muted-foreground">{label}</figcaption>
    </figure>
  );
}

/** Mostra o logótipo em fundo xadrez, claro e escuro, para avaliar transparências e contraste. */
export function LogoPreview({ light, dark }: { light: string | null; dark: string | null }) {
  if (!light) return null;
  return (
    <div className="grid grid-cols-3 gap-2" aria-label="Pré-visualização do logótipo em vários fundos">
      <Tile label="Transparência" src={light} bg={CHECKER} />
      <Tile label="Modo claro" src={light} bg={{ backgroundColor: "#fff" }} />
      {dark ? (
        <Tile label="Modo escuro" src={dark} bg={{ backgroundColor: "#0d0d10" }} />
      ) : (
        <Tile label="Modo escuro (cartão branco)" src={light} bg={{ backgroundColor: "#0d0d10" }} className="rounded bg-white p-1.5" />
      )}
    </div>
  );
}
