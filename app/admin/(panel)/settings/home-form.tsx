"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { saveHomeSettings } from "../../_actions/settings";
import { ImageUpload } from "../../_components/image-upload";
import { LocalizedField } from "../../_components/localized-field";
import { useAction } from "../../_components/use-action";

type Home = { heroImage: string | null; heroBadge: { pt: string; en: string } | null };

export function HomeForm({ initial, defaultBadge, defaultImage }: { initial: Home; defaultBadge: { pt: string; en: string }; defaultImage: string }) {
  const [image, setImage] = useState(initial.heroImage);
  const [badge, setBadge] = useState(initial.heroBadge ?? defaultBadge);
  const { run, pending } = useAction();
  return (
    <Card className="mt-6 max-w-xl p-6">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          // se a etiqueta for igual à original, não guarda override (continua a seguir o texto por omissão)
          const same = badge.pt === defaultBadge.pt && badge.en === defaultBadge.en;
          run(() => saveHomeSettings({ heroImage: image, heroBadge: same ? null : badge }), "Página inicial guardada");
        }}
      >
        <div>
          <h2 className="font-semibold">Foto da página inicial</h2>
          <p className="text-sm text-muted-foreground">A foto em formato vertical que aparece logo no início do site. Se a removeres, volta a usar-se a foto original.</p>
        </div>
        {!image && (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Foto atual (original do site)</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={defaultImage} alt="Foto atual da página inicial" className="aspect-[4/5] w-48 rounded-2xl border object-cover" />
          </div>
        )}
        <ImageUpload label={image ? "Foto atual (carregada por ti)" : "Substituir por outra foto"} folder="home" value={image} onChange={setImage} />
        <LocalizedField
          label="Etiqueta sobre a foto"
          value={badge}
          onChange={setBadge}
          hint="Texto pequeno no canto da foto. Já aparece o texto atual; altera-o à vontade."
        />
        <Button type="submit" disabled={pending}>Guardar</Button>
      </form>
    </Card>
  );
}
