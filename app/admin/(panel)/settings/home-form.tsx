"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MAX_HOME_PHOTOS, ORIGINAL_PHOTO, type HomePhoto } from "@/lib/home-photos";
import { saveHomeSettings } from "../../_actions/settings";
import { ImageListUpload } from "../../_components/image-upload";
import { emptyLocalized, LocalizedField, type Localized } from "../../_components/localized-field";
import { SortableList } from "../../_components/sortable-list";
import { useAction } from "../../_components/use-action";

type Item = { url: string; badge: Localized };

export function HomeForm({ initial, defaultBadge, defaultImage }: { initial: HomePhoto[]; defaultBadge: Localized; defaultImage: string }) {
  const original = (): Item => ({ url: ORIGINAL_PHOTO, badge: defaultBadge });
  const [photos, setPhotos] = useState<Item[]>(() => initial.map((p) => ({ url: p.url, badge: p.badge ?? (p.url === ORIGINAL_PHOTO ? defaultBadge : emptyLocalized()) })));
  const { run, pending } = useAction();
  const hasOriginal = photos.some((p) => p.url === ORIGINAL_PHOTO);
  const full = photos.length >= MAX_HOME_PHOTOS;

  function add(urls: string[]) {
    const room = MAX_HOME_PHOTOS - photos.length;
    if (urls.length > room) toast.error(`Máximo de ${MAX_HOME_PHOTOS} fotos: algumas não foram juntas.`);
    setPhotos((cur) => [...cur, ...urls.map((url) => ({ url, badge: emptyLocalized() }))].slice(0, MAX_HOME_PHOTOS));
  }

  return (
    <Card className="mt-6 max-w-xl p-6">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () =>
              saveHomeSettings({
                // etiqueta igual à original → null (continua a seguir o texto por omissão)
                photos: photos.map((p) => ({ url: p.url, badge: p.url === ORIGINAL_PHOTO && p.badge.pt === defaultBadge.pt && p.badge.en === defaultBadge.en ? null : p.badge })),
              }),
            "Fotos da página inicial guardadas",
          );
        }}
      >
        <div>
          <h2 className="font-semibold">Fotos da página inicial</h2>
          <p className="text-sm text-muted-foreground">
            Aparecem logo no início do site, em formato vertical (4:5). Com uma foto, fica fixa; com várias, vão passando sozinhas por esta ordem. Se tirares todas, volta a foto original.
          </p>
        </div>
        <SortableList
          items={photos}
          getId={(p) => p.url}
          onReorder={setPhotos}
          label="foto"
          className="space-y-3"
          itemClassName="rounded-xl border bg-card"
          renderItem={(p, { index, handle, buttons }) => (
            <div className="flex gap-3 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url === ORIGINAL_PHOTO ? defaultImage : p.url} alt="" className="aspect-[4/5] w-14 shrink-0 sm:w-20 self-start rounded-lg border object-cover" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-1">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    Foto {index + 1}
                    {p.url === ORIGINAL_PHOTO && <span className="font-normal text-muted-foreground"> · original do site</span>}
                  </span>
                  {photos.length > 1 && buttons}
                  {photos.length > 1 && handle}
                  <Button type="button" variant="ghost" size="icon-xs" aria-label={`Remover foto ${index + 1}`} onClick={() => setPhotos((cur) => cur.filter((x) => x.url !== p.url))}>
                    <X />
                  </Button>
                </div>
                <LocalizedField
                  label="Etiqueta"
                  value={p.badge}
                  onChange={(badge) => setPhotos((cur) => cur.map((x) => (x.url === p.url ? { ...x, badge } : x)))}
                  placeholder="Opcional"
                />
              </div>
            </div>
          )}
        />
        {!full && <ImageListUpload label="Adicionar fotos" folder="home" value={[]} onChange={add} />}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>Guardar</Button>
          {!hasOriginal && !full && (
            <Button type="button" variant="outline" onClick={() => setPhotos((cur) => [...cur, original()])}>
              Juntar a foto original
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
