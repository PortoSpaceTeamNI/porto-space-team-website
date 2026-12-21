"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { saveProject } from "../../../_actions/projects";
import { ImageUpload } from "../../../_components/image-upload";
import { emptyLocalized, LocalizedField, type Localized } from "../../../_components/localized-field";
import { slugify } from "../../../_components/slug";
import { useAction } from "../../../_components/use-action";

export type ProjectDraft = {
  id?: string;
  slug: string;
  name: string;
  tagline: Localized;
  description: Localized;
  coverUrl: string | null;
  logoUrl: string | null;
  stats: { value: string; label: Localized }[];
  gallery: { url: string; type: "image" | "video"; alt: Localized; caption?: Localized; subcaption?: Localized }[];
  visible: boolean;
};

export function ProjectEditor({ initial }: { initial: ProjectDraft | null }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [p, setP] = useState<ProjectDraft>(
    initial ?? { slug: "", name: "", tagline: emptyLocalized(), description: emptyLocalized(), coverUrl: null, logoUrl: null, stats: [], gallery: [], visible: true },
  );
  const [slugTouched, setSlugTouched] = useState(!!initial);

  function save() {
    run(
      () => saveProject(p),
      "Projeto guardado",
      (r) => {
        if (!initial || initial.slug !== r.slug) router.replace(`/admin/projects/${r.slug}`);
      },
    );
  }

  return (
    <form
      className="grid gap-6 lg:grid-cols-[1fr_320px]"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="space-y-6">
        <Card className="space-y-4 p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nome *</Label>
              <Input required value={p.name} onChange={(e) => setP({ ...p, name: e.target.value, slug: slugTouched ? p.slug : slugify(e.target.value) })} />
            </div>
            <div className="space-y-1.5">
              <Label>Slug *</Label>
              <Input required value={p.slug} onChange={(e) => { setSlugTouched(true); setP({ ...p, slug: e.target.value }); }} />
            </div>
          </div>
          <LocalizedField label="Tagline" required value={p.tagline} onChange={(tagline) => setP({ ...p, tagline })} />
          <LocalizedField label="Descrição" required multiline rows={8} value={p.description} onChange={(description) => setP({ ...p, description })} />
        </Card>

        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Estatísticas</h2>
            <Button type="button" size="xs" variant="outline" onClick={() => setP({ ...p, stats: [...p.stats, { value: "", label: emptyLocalized() }] })}><Plus /> Adicionar</Button>
          </div>
          {p.stats.map((s, i) => (
            <div key={i} className="flex items-start gap-2 rounded-lg border p-3">
              <div className="w-24 space-y-1.5">
                <Label>Valor</Label>
                <Input value={s.value} placeholder="320" onChange={(e) => setP({ ...p, stats: p.stats.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
              </div>
              <div className="flex-1">
                <LocalizedField label="Legenda" value={s.label} onChange={(label) => setP({ ...p, stats: p.stats.map((x, j) => (j === i ? { ...x, label } : x)) })} />
              </div>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Remover" className="mt-6" onClick={() => setP({ ...p, stats: p.stats.filter((_, j) => j !== i) })}><Trash2 /></Button>
            </div>
          ))}
          {p.stats.length === 0 && <p className="text-sm text-muted-foreground">Sem estatísticas.</p>}
        </Card>

        <Card className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Galeria</h2>
            <Button type="button" size="xs" variant="outline" onClick={() => setP({ ...p, gallery: [...p.gallery, { url: "", type: "image", alt: emptyLocalized() }] })}><Plus /> Adicionar</Button>
          </div>
          {p.gallery.map((g, i) => {
            const set = (patch: Partial<typeof g>) => setP({ ...p, gallery: p.gallery.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
            return (
              <div key={i} className="space-y-3 rounded-lg border p-3">
                <div className="flex items-start gap-3">
                  <select className="h-9 rounded-md border bg-background px-2 text-sm" value={g.type} onChange={(e) => set({ type: e.target.value as "image" | "video" })}>
                    <option value="image">Imagem</option>
                    <option value="video">Vídeo (URL)</option>
                  </select>
                  <div className="flex-1">
                    {g.type === "image" ? (
                      <ImageUpload folder="projects" value={g.url || null} onChange={(url) => set({ url: url ?? "" })} />
                    ) : (
                      <Input type="url" placeholder="https://… (mp4 ou embed)" value={g.url} onChange={(e) => set({ url: e.target.value })} />
                    )}
                  </div>
                  <Button type="button" variant="ghost" size="icon-sm" aria-label="Remover" onClick={() => setP({ ...p, gallery: p.gallery.filter((_, j) => j !== i) })}><Trash2 /></Button>
                </div>
                <LocalizedField label="Texto alternativo" value={g.alt} onChange={(alt) => set({ alt })} />
                <LocalizedField label="Legenda (título)" value={g.caption ?? emptyLocalized()} onChange={(caption) => set({ caption })} />
                <LocalizedField label="Legenda (subtítulo)" value={g.subcaption ?? emptyLocalized()} onChange={(subcaption) => set({ subcaption })} />
              </div>
            );
          })}
          {p.gallery.length === 0 && <p className="text-sm text-muted-foreground">Galeria vazia.</p>}
        </Card>
      </div>

      <aside className="space-y-6">
        <Card className="space-y-4 p-5">
          <ImageUpload label="Capa" folder="projects" value={p.coverUrl} onChange={(coverUrl) => setP({ ...p, coverUrl })} />
          <ImageUpload contain label="Logótipo" folder="projects" value={p.logoUrl} onChange={(logoUrl) => setP({ ...p, logoUrl })} />
          <label className="flex items-center gap-2 text-sm"><Switch checked={p.visible} onCheckedChange={(visible) => setP({ ...p, visible })} /> Visível no site</label>
        </Card>
        <div className="sticky bottom-4 flex gap-2">
          <Button type="submit" disabled={pending} className="flex-1">Guardar</Button>
          <Button type="button" variant="outline" onClick={() => router.push("/admin/projects")}>Voltar</Button>
        </div>
      </aside>
    </form>
  );
}
