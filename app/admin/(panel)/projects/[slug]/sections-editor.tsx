"use client";

import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ProjectSection } from "@/lib/data";
import { saveProjectSections } from "../../../_actions/projects";
import { ImageListUpload, ImageUpload } from "../../../_components/image-upload";
import { LocalizedField, emptyLocalized } from "../../../_components/localized-field";
import { useAction } from "../../../_components/use-action";

type Team = ProjectSection["teams"][number];

export function SectionsEditor({ slug, initial }: { slug: string; initial: ProjectSection | null }) {
  const [hero, setHero] = useState(initial?.hero ?? null);
  const [teams, setTeams] = useState<Team[]>(initial?.teams ?? []);
  const [upcoming, setUpcoming] = useState(initial?.upcoming ?? null);
  const { run, pending } = useAction();

  const setTeam = (i: number, patch: Partial<Team>) => setTeams((t) => t.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) =>
    setTeams((t) => {
      const j = i + d;
      if (j < 0 || j >= t.length) return t;
      const c = [...t];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });

  return (
    <form
      className="mt-10 max-w-3xl space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            saveProjectSections({
              slug,
              hero: hero && { url: hero.url, alt: hero.alt },
              teams,
              upcoming: upcoming && { title: upcoming.title, eyebrow: upcoming.eyebrow, body: upcoming.body, image: upcoming.image ?? null, alt: upcoming.alt ?? emptyLocalized() },
            }),
          "Equipas e secções guardadas",
        );
      }}
    >
      <div>
        <h2 className="text-lg font-semibold">As nossas equipas</h2>
        <p className="text-sm text-muted-foreground">Os departamentos/equipas que aparecem na página pública deste projeto.</p>
      </div>

      <Card className="space-y-3 p-5">
        <h3 className="font-medium">Imagem ao lado das equipas</h3>
        <ImageUpload
          label="Imagem"
          folder="projects"
          value={hero?.url ?? null}
          onChange={(url) => setHero(url ? { url, alt: hero?.alt ?? emptyLocalized() } : null)}
          contain
        />
        {hero && <LocalizedField label="Texto alternativo (acessibilidade)" value={hero.alt} onChange={(alt) => setHero({ ...hero, alt })} />}
      </Card>

      {teams.map((t, i) => (
        <Card key={i} className="space-y-4 p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-medium">Equipa {i + 1}</h3>
            <div className="flex gap-1">
              <Button type="button" variant="ghost" size="icon" aria-label="Subir" disabled={i === 0} onClick={() => move(i, -1)}><ChevronUp /></Button>
              <Button type="button" variant="ghost" size="icon" aria-label="Descer" disabled={i === teams.length - 1} onClick={() => move(i, 1)}><ChevronDown /></Button>
              <Button type="button" variant="ghost" size="icon" aria-label="Remover equipa" onClick={() => setTeams((x) => x.filter((_, j) => j !== i))}><Trash2 /></Button>
            </div>
          </div>
          <LocalizedField label="Nome" value={t.name} onChange={(name) => setTeam(i, { name })} />
          <div className="space-y-1.5">
            <Label>Sigla (aparece a vermelho junto ao nome)</Label>
            <Input value={t.code ?? ""} maxLength={10} placeholder="ex.: TTC" className="max-w-40 uppercase" onChange={(e) => setTeam(i, { code: e.target.value.toUpperCase() })} />
          </div>
          <LocalizedField label="Texto" value={t.text} onChange={(text) => setTeam(i, { text })} multiline rows={5} />
          <div className="space-y-2">
            <p className="text-sm font-medium">Pontos (lista)</p>
            {t.bullets.map((b, k) => (
              <div key={k} className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <LocalizedField label={`Ponto ${k + 1}`} value={b} onChange={(v) => setTeam(i, { bullets: t.bullets.map((x, j) => (j === k ? v : x)) })} />
                </div>
                <Button type="button" variant="ghost" size="icon" aria-label="Remover ponto" className="mt-6" onClick={() => setTeam(i, { bullets: t.bullets.filter((_, j) => j !== k) })}><Trash2 /></Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setTeam(i, { bullets: [...t.bullets, emptyLocalized()] })}><Plus /> Acrescentar ponto</Button>
          </div>
          <ImageListUpload label="Fotos da equipa" folder="projects" value={t.images} onChange={(images) => setTeam(i, { images })} />
        </Card>
      ))}
      <Button type="button" variant="outline" onClick={() => setTeams((t) => [...t, { name: emptyLocalized(), text: emptyLocalized(), bullets: [], images: [] }])}>
        <Plus /> Acrescentar equipa
      </Button>

      <div className="pt-4">
        <h2 className="text-lg font-semibold">Secção “Em construção”</h2>
        <p className="text-sm text-muted-foreground">O destaque no fim da página (ex.: Invictus III).</p>
      </div>
      {upcoming ? (
        <Card className="space-y-4 p-5">
          <LocalizedField label="Título" value={upcoming.title} onChange={(title) => setUpcoming({ ...upcoming, title })} />
          <LocalizedField label="Etiqueta (opcional)" value={upcoming.eyebrow} onChange={(eyebrow) => setUpcoming({ ...upcoming, eyebrow })} />
          <LocalizedField label="Texto" value={upcoming.body} onChange={(body) => setUpcoming({ ...upcoming, body })} multiline rows={4} />
          <ImageUpload label="Imagem" folder="projects" value={upcoming.image ?? null} onChange={(image) => setUpcoming({ ...upcoming, image: image ?? undefined })} contain />
          <LocalizedField label="Texto alternativo da imagem" value={upcoming.alt ?? emptyLocalized()} onChange={(alt) => setUpcoming({ ...upcoming, alt })} />
          <Button type="button" variant="outline" size="sm" onClick={() => setUpcoming(null)}><Trash2 /> Remover esta secção</Button>
        </Card>
      ) : (
        <Button type="button" variant="outline" onClick={() => setUpcoming({ title: emptyLocalized(), eyebrow: emptyLocalized(), body: emptyLocalized() })}>
          <Plus /> Acrescentar secção
        </Button>
      )}

      <Button type="submit" disabled={pending}>Guardar equipas e secção</Button>
    </form>
  );
}
