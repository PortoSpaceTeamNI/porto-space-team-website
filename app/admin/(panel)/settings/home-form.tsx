"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { saveHomeSettings } from "../../_actions/settings";
import { ImageUpload } from "../../_components/image-upload";
import { LocalizedField } from "../../_components/localized-field";
import { useAction } from "../../_components/use-action";

type Home = { heroImage: string | null; heroBadge: { pt: string; en: string } | null };

export function HomeForm({ initial, defaultBadge }: { initial: Home; defaultBadge: { pt: string; en: string } }) {
  const [image, setImage] = useState(initial.heroImage);
  const [badge, setBadge] = useState(initial.heroBadge ?? { pt: "", en: "" });
  const { run, pending } = useAction();
  return (
    <Card className="mt-6 max-w-xl p-6">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveHomeSettings({ heroImage: image, heroBadge: badge }), "Página inicial guardada");
        }}
      >
        <div>
          <h2 className="font-semibold">Foto da página inicial</h2>
          <p className="text-sm text-muted-foreground">A foto em formato vertical que aparece logo no início do site. Se a removeres, volta a usar-se a foto original.</p>
        </div>
        <ImageUpload label="Foto" folder="home" value={image} onChange={setImage} />
        <LocalizedField
          label="Etiqueta sobre a foto"
          value={badge}
          onChange={setBadge}
          placeholder={`${defaultBadge.pt} / ${defaultBadge.en}`}
          hint="Texto pequeno no canto da foto (ex.: EuRoC 2025). Vazio = usa o texto original."
        />
        <Button type="submit" disabled={pending}>Guardar</Button>
      </form>
    </Card>
  );
}
