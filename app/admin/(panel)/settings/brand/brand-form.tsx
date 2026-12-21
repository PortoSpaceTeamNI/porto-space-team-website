"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Brand } from "@/lib/data";
import { saveBrand } from "../../../_actions/content";
import { ImageUpload } from "../../../_components/image-upload";
import { useAction } from "../../../_components/use-action";

export function BrandForm({ initial, defaultLogo }: { initial: Brand; defaultLogo: string }) {
  const [v, setV] = useState(initial);
  const { run, pending } = useAction();
  const set = <K extends keyof Brand>(k: K, val: Brand[K]) => setV((s) => ({ ...s, [k]: val }));
  const text = (k: "email" | "instagram" | "facebook" | "linkedin" | "maps", label: string, hint?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} value={v[k]} onChange={(e) => set(k, e.target.value)} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
  return (
    <form
      className="max-w-2xl space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveBrand(v), "Marca e contactos guardados");
      }}
    >
      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="font-semibold">Logótipo</h2>
        <p className="text-sm text-muted-foreground">Aparece no menu e no rodapé do site. Se o removeres, volta o logótipo original.</p>
        {!v.logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={defaultLogo} alt="Logótipo atual" className="size-16 rounded-lg border bg-white object-contain p-1" />
        )}
        <ImageUpload label={v.logo ? "Logótipo atual (carregado por ti)" : "Substituir logótipo"} folder="brand" value={v.logo} onChange={(x) => set("logo", x)} contain />
      </Card>
      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="font-semibold">Imagem larga do Sobre</h2>
        <p className="text-sm text-muted-foreground">Faixa de imagem entre o topo e a missão da página Sobre (ex.: o foguete deitado). Sem imagem, aparece o foguete Invictus II deitado sobre fundo escuro. Uma foto panorâmica (21:9) funciona melhor. O texto alternativo edita-se em Textos → Sobre.</p>
        <ImageUpload label={v.aboutBanner ? "Imagem atual" : "Carregar imagem"} folder="brand" value={v.aboutBanner} onChange={(x) => set("aboutBanner", x)} />
      </Card>
      <Card className="space-y-4 p-5 sm:p-6">
        <h2 className="font-semibold">Contacto e redes sociais</h2>
        {text("email", "Email de contacto", "Mostrado na página de Contacto.")}
        {text("instagram", "Instagram")}
        {text("facebook", "Facebook")}
        {text("linkedin", "LinkedIn")}
        {text("maps", "Ligação do Google Maps", "Abre ao clicar na localização. O texto da localização edita-se em Textos → Contacto.")}
      </Card>
      <Button type="submit" disabled={pending}>Guardar</Button>
    </form>
  );
}
