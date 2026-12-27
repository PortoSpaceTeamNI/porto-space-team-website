"use client";

import { Copy, ExternalLink, Eye, EyeOff, Home, Layers, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import type { GridGroup } from "@/components/site/sponsors-grid";
import {
  addSponsorYear,
  deleteSponsor,
  deleteSponsorCategory,
  removeSponsorYear,
  reorderSponsorCategories,
  reorderSponsors,
  saveSponsor,
  saveSponsorCategory,
  setActiveSponsorYear,
  setSponsorCategory,
  setSponsorCategoryVisible,
  setSponsorFlags,
} from "../../_actions/sponsors";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { EmptyState } from "../../_components/page-header";
import { FormDialog } from "../../_components/form-dialog";
import { ImageUpload } from "../../_components/image-upload";
import { emptyLocalized, LocalizedField, type Localized } from "../../_components/localized-field";
import { ReadOnly } from "../../_components/read-only";
import { SortableList } from "../../_components/sortable-list";
import { useAction } from "../../_components/use-action";
import { CopyDialog } from "./copy-dialog";
import { LogoPreview } from "./logo-preview";
import { SPONSOR_PRESETS, TIER_INFO } from "./presets";
import { SponsorsPreview } from "./preview";
import { TierHint } from "./tier-hint";

type Category = { id: string; name: Localized; tier: number; position: number; hiddenYears: string[] };
type Sponsor = {
  id: string;
  categoryId: string;
  name: string;
  url: string | null;
  logoLight: string;
  logoDark: string | null;
  description: Localized | null;
  position: number;
  visible: boolean;
  showOnHome: boolean;
  year: string;
};
type CatDraft = { id?: string; name: Localized; tier: number };
type SpDraft = {
  id?: string;
  categoryId: string;
  name: string;
  url: string;
  logoLight: string | null;
  logoDark: string | null;
  description: Localized;
  visible: boolean;
  showOnHome: boolean;
  year: string;
};
type Errors = Partial<Record<"name" | "url" | "logoLight" | "categoryId" | "tierName", string>>;

const FieldError = ({ id, msg }: { id: string; msg?: string }) =>
  msg ? (
    <p id={id} role="alert" className="text-xs font-medium text-destructive">
      {msg}
    </p>
  ) : null;

function validUrl(v: string) {
  return /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v.trim());
}

function CheckerThumb({ src }: { src: string }) {
  return (
    <div
      className="flex h-11 w-14 shrink-0 items-center justify-center rounded-md border p-1"
      style={{
        backgroundColor: "#fff",
        backgroundImage: "conic-gradient(#ececec 25%, transparent 0 50%, #ececec 0 75%, transparent 0)",
        backgroundSize: "10px 10px",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="max-h-full max-w-full object-contain" />
    </div>
  );
}

type Props = { categories: Category[]; sponsors: Sponsor[]; years: string[]; activeYear: string; canEdit: boolean };

export function SponsorsManager({ categories, sponsors, years, activeYear, canEdit }: Props) {
  const { run, pending } = useAction();
  const [allCats, setCats] = useState(categories);
  const [all, setSps] = useState(sponsors);
  const [seen, setSeen] = useState({ categories, sponsors });
  if (seen.categories !== categories || seen.sponsors !== sponsors) {
    setSeen({ categories, sponsors });
    setCats(categories);
    setSps(sponsors);
  }
  // abre no ano que está à mostra no site; o resto da página trabalha só com o ano escolhido
  const [picked, setPicked] = useState<string | null>(null);
  const year = picked && years.includes(picked) ? picked : activeYear;
  const sps = useMemo(() => all.filter((s) => s.year === year), [all, year]);
  // cada ano usa os tipos que quiser (há anos sem Diamante): `visible` é relativo ao ano escolhido
  const cats = useMemo(() => allCats.map((c) => ({ ...c, visible: !c.hiddenYears.includes(year) })), [allCats, year]);
  const live = year === activeYear;
  const [copying, setCopying] = useState(false);
  const [newYear, setNewYear] = useState<{ start: string; from: string } | null>(null);
  const [cat, setCat] = useState<CatDraft | null>(null);
  const [sp, setSp] = useState<SpDraft | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  const revert = () => {
    setCats(categories);
    setSps(sponsors);
  };

  const groups: GridGroup[] = useMemo(
    () =>
      cats
        .map((c) => ({
          id: c.id,
          name: c.name,
          tier: c.tier,
          sponsors: !c.visible ? [] : sps
            .filter((s) => s.categoryId === c.id && s.visible)
            .map((s) => ({ id: s.id, name: s.name || "—", url: s.url, logoLight: s.logoLight, logoDark: s.logoDark, description: s.description })),
        }))
        .filter((g) => g.sponsors.length > 0),
    [cats, sps],
  );
  const hiddenCount = sps.filter((s) => !s.visible).length;
  const homeCount = sps.filter((s) => s.showOnHome && s.visible).length;

  function reorderCats(next: Category[]) {
    setCats(next);
    run(async () => {
      const r = await reorderSponsorCategories(next.map((c) => c.id));
      if (!r.ok) revert();
      return r;
    }, "Ordem dos tipos guardada");
  }
  function reorderIn(categoryId: string, next: Sponsor[]) {
    setSps((prev) => [...prev.filter((s) => s.categoryId !== categoryId || s.year !== year), ...next]);
    run(async () => {
      const r = await reorderSponsors(categoryId, next.map((s) => s.id));
      if (!r.ok) revert();
      return r;
    }, "Ordem guardada");
  }
  function flag(s: Sponsor, patch: { visible?: boolean; showOnHome?: boolean }) {
    setSps((prev) => prev.map((x) => (x.id === s.id ? { ...x, ...patch } : x)));
    run(async () => {
      const r = await setSponsorFlags(s.id, patch);
      if (!r.ok) revert();
      return r;
    });
  }

  function changeType(s: Sponsor, categoryId: string) {
    const name = allCats.find((c) => c.id === categoryId)?.name.pt ?? "";
    // vai para o fim do novo tipo, como no servidor
    setSps((prev) => [...prev.filter((x) => x.id !== s.id), { ...s, categoryId }]);
    run(async () => {
      const r = await setSponsorCategory(s.id, categoryId);
      if (!r.ok) revert();
      return r;
    }, `${s.name} passou para ${name}`);
  }

  // arrastar para outro tipo: destaca a secção por baixo do ponteiro e, ao largar, muda o tipo
  const [dropOn, setDropOn] = useState<string | null>(null);
  function dragOutside(s: Sponsor, point: { x: number; y: number }, phase: "move" | "drop" | "end") {
    const target =
      phase === "end"
        ? null
        : (document
            .elementsFromPoint(point.x, point.y)
            .map((el) => (el as HTMLElement).dataset?.tierId)
            .find((id) => id && id !== s.categoryId) ?? null);
    if (phase !== "drop") setDropOn(target);
    else if (target) changeType(s, target);
    return !!target;
  }

  function openSponsor(categoryId?: string, s?: Sponsor) {
    setErrors({});
    setSp(
      s
        ? { ...s, url: s.url ?? "", description: s.description ?? emptyLocalized() }
        : { categoryId: categoryId ?? cats[0].id, name: "", url: "", logoLight: null, logoDark: null, description: emptyLocalized(), visible: true, showOnHome: false, year },
    );
  }

  function submitSponsor() {
    if (!sp) return;
    const e: Errors = {};
    if (!sp.name.trim()) e.name = "Indica o nome do patrocinador.";
    if (sp.url.trim() && !validUrl(sp.url)) e.url = "O link tem de começar por http:// ou https:// (ex.: https://empresa.pt).";
    if (!sp.logoLight) e.logoLight = "Carrega o logótipo — é obrigatório.";
    if (!cats.some((c) => c.id === sp.categoryId)) e.categoryId = "Escolhe o tipo de patrocínio.";
    setErrors(e);
    if (Object.keys(e).length) return;
    run(() => saveSponsor({ ...sp, logoLight: sp.logoLight ?? "" }), "Patrocinador guardado", () => setSp(null));
  }

  function submitCategory() {
    if (!cat) return;
    if (!cat.name.pt.trim() || !cat.name.en.trim()) {
      setErrors({ tierName: "Preenche o nome em português e em inglês (separadores PT / EN)." });
      return;
    }
    setErrors({});
    run(() => saveSponsorCategory({ id: cat.id, name: cat.name, tier: cat.tier }), "Tipo guardado", () => setCat(null));
  }

  const draftCategory = cats.find((c) => c.id === sp?.categoryId);

  /** Confirmação para escolher o ano que o site mostra (estrela do separador e botão "Mostrar no site"). */
  const showYear = (y: string, trigger: React.ReactNode) => {
    const visible = all.filter((s) => s.year === y && s.visible && !allCats.find((c) => c.id === s.categoryId)?.hiddenYears.includes(y)).length;
    return (
      <ConfirmDialog
        title={`Mostrar os patrocinadores de ${y} no site?`}
        description={
          visible === 0
            ? `Atenção: ${y} não tem nenhum patrocinador visível, por isso o site fica sem patrocinadores. Os de ${activeYear} continuam guardados.`
            : `O site passa a mostrar os ${visible} patrocinadores visíveis de ${y}. Os de ${activeYear} deixam de aparecer, mas continuam guardados.`
        }
        confirmLabel="Mostrar no site"
        onConfirm={() => run(() => setActiveSponsorYear(y), `O site mostra agora ${y}`, () => setPicked(y))}
        trigger={trigger}
      />
    );
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Ano letivo">
        {/* do mais antigo para o mais recente, da esquerda para a direita */}
        {[...years].reverse().map((y) => {
          const on = y === year;
          const shown = y === activeYear;
          return (
            <div key={y} className={cn("inline-flex items-center rounded-full border text-sm transition-colors", on ? "border-primary bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted")}>
              {shown ? (
                <span className="py-1.5 pl-3" title={`${y} está à mostra no site`}>
                  <Star className="size-4 fill-amber-400 text-amber-500" aria-label="À mostra no site" />
                </span>
              ) : (
                canEdit &&
                showYear(
                  y,
                  <button type="button" disabled={pending} aria-label={`Mostrar ${y} no site`} title={`Clica na estrela para mostrar ${y} no site`} className="rounded-full py-1.5 pl-3 text-muted-foreground transition-colors hover:text-amber-500">
                    <Star className="size-4" />
                  </button>,
                )
              )}
              <button type="button" aria-pressed={on} title={`Ver os patrocinadores de ${y}`} onClick={() => setPicked(y)} className={cn("inline-flex items-center gap-1.5 rounded-full py-1.5 pr-3", shown || canEdit ? "pl-2" : "pl-3")}>
                {y}
                <span className="text-xs tabular-nums opacity-70">{all.filter((s) => s.year === y).length}</span>
              </button>
            </div>
          );
        })}
        {canEdit && (
          <Button variant="outline" size="sm" onClick={() => setNewYear({ start: String(Math.max(...years.map((y) => Number(y.slice(0, 4)))) + 1), from: sps.length ? year : activeYear })}>
            <Plus /> Adicionar ano letivo
          </Button>
        )}
      </div>

      <div className={cn("mb-4 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-2.5 text-sm", live ? "border-amber-500/40 bg-amber-500/5" : "bg-muted/40")}>
        <Star className={cn("size-4 shrink-0", live ? "fill-amber-400 text-amber-500" : "text-muted-foreground")} aria-hidden />
        <p className="min-w-0 flex-1">
          {live ? <>O site está a mostrar os patrocinadores de <b>{year}</b>.{canEdit && years.length > 1 && <span className="text-muted-foreground"> Para apagar este ano, põe primeiro a estrela noutro.</span>}</> : <>Os patrocinadores de <b>{year}</b> estão guardados, mas não aparecem no site. À mostra está <b>{activeYear}</b>.</>}
        </p>
        {canEdit && !live && (
          <div className="flex flex-wrap gap-2">
            <ConfirmDialog
              destructive
              title={`Apagar o ano letivo ${year}?`}
              description={
                sps.length === 0
                  ? "Está vazio, por isso não se perde nenhum patrocinador."
                  : `Vais apagar ${sps.length === 1 ? "1 patrocinador" : `os ${sps.length} patrocinadores`} de ${year}, com os links e as descrições. Não dá para recuperar. Os outros anos letivos e o site não mudam.`
              }
              confirmLabel={sps.length === 0 ? "Apagar ano" : `Apagar ${year} e ${sps.length === 1 ? "1 patrocinador" : `${sps.length} patrocinadores`}`}
              onConfirm={() => run(() => removeSponsorYear(year, sps.length > 0), `Ano letivo ${year} apagado`, () => setPicked(null))}
              trigger={<Button variant="ghost" size="sm" className="text-destructive" disabled={pending}><Trash2 /> Apagar ano</Button>}
            />
            {showYear(year, <Button size="sm" disabled={pending}><Star /> Mostrar no site</Button>)}
          </div>
        )}
      </div>

      <ReadOnly enabled={!canEdit}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {sps.length} patrocinador(es) em {year} · {cats.filter((c) => c.visible).length} tipo(s) · {homeCount} na página inicial
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => (setErrors({}), setCat({ name: emptyLocalized(), tier: 3 }))}>
            <Layers /> Novo tipo
          </Button>
          {all.some((s) => s.year !== year) && (
            <Button variant="outline" onClick={() => setCopying(true)}>
              <Copy /> Copiar de outro ano
            </Button>
          )}
          <Button disabled={cats.length === 0} onClick={() => openSponsor()}>
            <Plus /> Novo patrocinador
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_26rem] 2xl:grid-cols-[minmax(0,1fr)_32rem]">
        <div className="min-w-0">
          {cats.length === 0 ? (
            <EmptyState icon={Layers} title="Ainda não há tipos de patrocínio" description="Os tipos (Principal, Ouro, Prata…) agrupam os patrocinadores e definem o tamanho dos logótipos no site.">
              <Button variant="outline" onClick={() => (setErrors({}), setCat({ name: emptyLocalized(), tier: 3 }))}>
                Criar um tipo manualmente
              </Button>
            </EmptyState>
          ) : (
            <SortableList
              items={cats}
              getId={(c) => c.id}
              onReorder={reorderCats}
              disabled={pending}
              label="tipo de patrocínio"
              className="space-y-4"
              renderItem={(c, ctx) => {
                const list = sps.filter((s) => s.categoryId === c.id);
                return (
                  <section data-tier-id={c.id} className={cn("rounded-xl border bg-card transition-shadow", dropOn === c.id && "border-primary ring-2 ring-primary/50")} aria-label={`Tipo ${c.name.pt}`}>
                    <header className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b px-2 py-2 sm:px-3">
                      {ctx.handle}
                      {/* o nome nunca encolhe: com pouco espaço são as etiquetas que passam para a linha de baixo */}
                      <div className="min-w-fit flex-1">
                        <h2 className={cn("font-semibold leading-tight", !c.visible && "text-muted-foreground")}>{c.name.pt}</h2>
                        <p className="truncate text-xs text-muted-foreground">{c.name.en}</p>
                      </div>
                      {dropOn === c.id && <Badge>Larga para mover para {c.name.pt}</Badge>}
                      <TierHint tier={c.tier} label className="hidden sm:inline-flex" />
                      <Badge variant="outline">Tamanho {c.tier}</Badge>
                      {!c.visible && <Badge variant="secondary"><EyeOff /> {c.name.pt} oculto em {year}</Badge>}
                      <div className="flex items-center">
                        {ctx.buttons}
                        <ConfirmDialog
                          title={c.visible ? `Não usar "${c.name.pt}" em ${year}?` : `Usar "${c.name.pt}" em ${year}?`}
                          description={
                            c.visible
                              ? `${list.length ? "Os patrocinadores deste tipo ficam guardados, mas não aparecem no site em " + year + "." : "A secção deixa de contar para " + year + "."} Os outros anos letivos não mudam.`
                              : `A secção volta a contar para ${year} e aparece no site quando tiver patrocinadores visíveis. Os outros anos letivos não mudam.`
                          }
                          confirmLabel={c.visible ? "Não usar" : "Usar"}
                          onConfirm={() => run(() => setSponsorCategoryVisible(c.id, !c.visible, year), c.visible ? `${c.name.pt} não se usa em ${year}` : `${c.name.pt} usa-se em ${year}`)}
                          trigger={
                            <Button variant="ghost" size="icon-xs" aria-label={c.visible ? `Não usar ${c.name.pt} em ${year}` : `Usar ${c.name.pt} em ${year}`} title={c.visible ? `Usa-se em ${year}: clica para tirar` : `Não se usa em ${year}: clica para usar`}>
                              {c.visible ? <Eye /> : <EyeOff className="text-muted-foreground" />}
                            </Button>
                          }
                        />
                        <Button variant="ghost" size="icon-xs" aria-label={`Editar tipo ${c.name.pt}`} onClick={() => (setErrors({}), setCat(c))}>
                          <Pencil />
                        </Button>
                        <ConfirmDialog
                          destructive
                          title={`Apagar o tipo "${c.name.pt}"?`}
                          description={all.some((s) => s.categoryId === c.id) ? "Ainda tem patrocinadores, neste ou noutro ano letivo: move-os para outro tipo ou apaga-os primeiro." : "Os tipos são comuns a todos os anos letivos."}
                          confirmLabel="Apagar"
                          onConfirm={() => run(() => deleteSponsorCategory(c.id), "Tipo apagado")}
                          trigger={
                            <Button variant="ghost" size="icon-xs" aria-label={`Apagar tipo ${c.name.pt}`}>
                              <Trash2 />
                            </Button>
                          }
                        />
                      </div>
                    </header>
                    {(c.visible || list.length > 0) && <div className={cn("p-2 sm:p-3", !c.visible && "opacity-60")}>
                      {list.length === 0 ? (
                        <p className="rounded-lg border border-dashed px-3 py-5 text-center text-sm text-muted-foreground">Sem patrocinadores neste tipo em {year}.</p>
                      ) : (
                        <SortableList
                          items={list}
                          getId={(s) => s.id}
                          onReorder={(next) => reorderIn(c.id, next)}
                          onOutside={dragOutside}
                          disabled={pending}
                          label="patrocinador"
                          className="space-y-2"
                          itemClassName="bg-card"
                          renderItem={(s, sc) => (
                            <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-2 rounded-lg border bg-background p-2", !s.visible && "opacity-70")}>
                              {sc.handle}
                              <CheckerThumb src={s.logoLight} />
                              <div className="min-w-0 flex-1 basis-32">
                                <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                                  <span className="truncate">{s.name}</span>
                                  {!s.visible && <EyeOff className="size-3.5 shrink-0 text-muted-foreground" aria-label="Escondido" />}
                                </p>
                                {s.url ? (
                                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 truncate text-xs text-muted-foreground hover:text-foreground">
                                    <span className="truncate">{s.url.replace(/^https?:\/\//, "")}</span>
                                    <ExternalLink className="size-3 shrink-0" aria-hidden />
                                  </a>
                                ) : (
                                  <p className="text-xs text-muted-foreground">sem link</p>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                <select
                                  aria-label={`Tipo de patrocínio de ${s.name}`}
                                  title="Mudar o tipo de patrocínio"
                                  className="h-7 max-w-32 rounded-md border bg-background px-1.5 text-xs"
                                  disabled={pending}
                                  value={s.categoryId}
                                  onChange={(e) => changeType(s, e.target.value)}
                                >
                                  {cats.map((x) => <option key={x.id} value={x.id}>{x.name.pt}</option>)}
                                </select>
                                <label className="flex cursor-pointer items-center gap-1.5">
                                  <Switch size="sm" checked={s.visible} disabled={pending} onCheckedChange={(visible) => flag(s, { visible })} aria-label={`Visível no site: ${s.name}`} />
                                  Visível
                                </label>
                                <label className="flex cursor-pointer items-center gap-1.5">
                                  <Switch size="sm" checked={s.showOnHome} disabled={pending || !s.visible} onCheckedChange={(showOnHome) => flag(s, { showOnHome })} aria-label={`Mostrar na página inicial: ${s.name}`} />
                                  <Home className="size-3" aria-hidden /> Início
                                </label>
                              </div>
                              <div className="ml-auto flex items-center">
                                {sc.buttons}
                                <Button variant="ghost" size="icon-xs" aria-label={`Editar ${s.name}`} onClick={() => openSponsor(c.id, s)}>
                                  <Pencil />
                                </Button>
                                <ConfirmDialog
                                  destructive
                                  title={`Apagar ${s.name}?`}
                                  confirmLabel="Apagar"
                                  onConfirm={() => run(() => deleteSponsor(s.id), "Patrocinador apagado")}
                                  trigger={
                                    <Button variant="ghost" size="icon-xs" aria-label={`Apagar ${s.name}`}>
                                      <Trash2 />
                                    </Button>
                                  }
                                />
                              </div>
                            </div>
                          )}
                        />
                      )}
                      <Button variant="ghost" size="sm" className="mt-2" onClick={() => openSponsor(c.id)}>
                        <Plus /> Adicionar a {c.name.pt}
                      </Button>
                    </div>}
                  </section>
                );
              }}
            />
          )}
        </div>

        <div className="min-w-0 xl:sticky xl:top-4">
          <SponsorsPreview groups={groups} hidden={hiddenCount} />
          <p className="mt-2 text-xs text-muted-foreground">
            Para trocar um patrocinador de tipo, arrasta-o para a secção do outro tipo ou escolhe o tipo na lista da linha dele. A ordem dos tipos e dos patrocinadores é a mesma do site. “Início” escolhe os que aparecem na faixa da página inicial (se nenhum for escolhido, mostram-se os primeiros).
          </p>
        </div>
      </div>
      </ReadOnly>

      {copying && <CopyDialog key={year} to={year} years={years} sponsors={all} categories={allCats} onClose={() => setCopying(false)} />}

      {/* Ano letivo */}
      <FormDialog
        open={newYear !== null}
        onClose={() => setNewYear(null)}
        title="Adicionar ano letivo"
        pending={pending}
        submitLabel="Adicionar"
        onSubmit={() => newYear && run(() => addSponsorYear(Number(newYear.start), newYear.from || null), "Ano letivo adicionado", (r) => (setPicked(r.year), setNewYear(null)))}
      >
        {newYear && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="sp-year">Ano em que começa</Label>
              <Input id="sp-year" type="number" min={2015} max={2100} required value={newYear.start} onChange={(e) => setNewYear({ ...newYear, start: e.target.value })} className="w-32" />
              {Number(newYear.start) >= 2015 && <p className="text-xs text-muted-foreground">Fica criado {newYear.start}/{String(Number(newYear.start) + 1).slice(2)}. O site só muda quando carregares em “Mostrar no site”.</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-year-from">Começar com</Label>
              <select id="sp-year-from" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={newYear.from} onChange={(e) => setNewYear({ ...newYear, from: e.target.value })}>
                {years.map((y) => {
                  const n = all.filter((s) => s.year === y).length;
                  return n > 0 && <option key={y} value={y}>Cópia de {y} ({n} patrocinadores)</option>;
                })}
                <option value="">Vazio</option>
              </select>
              <p className="text-xs text-muted-foreground">Para trazer só alguns, começa vazio e usa depois “Copiar de outro ano”.</p>
            </div>
          </>
        )}
      </FormDialog>

      {/* Tipo de patrocínio */}
      <FormDialog open={!!cat} onClose={() => setCat(null)} title={cat?.id ? "Editar tipo de patrocínio" : "Novo tipo de patrocínio"} pending={pending} onSubmit={submitCategory}>
        {cat && (
          <>
            {!cat.id && (
              <div className="space-y-1.5">
                <Label>Começar por um modelo</Label>
                <div className="flex flex-wrap gap-1.5">
                  {SPONSOR_PRESETS.map((p) => (
                    <Button key={p.name.pt} type="button" variant="outline" size="xs" onClick={() => setCat({ ...cat, name: { ...p.name }, tier: p.tier })}>
                      {p.name.pt}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            <LocalizedField label="Nome do tipo" required value={cat.name} onChange={(name) => setCat({ ...cat, name })} hint="Aparece como título da secção no site." />
            <FieldError id="cat-err" msg={errors.tierName} />
            <div className="space-y-1.5">
              <Label id="tier-label">Tamanho dos logótipos no site</Label>
              <div role="radiogroup" aria-labelledby="tier-label" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {TIER_INFO.map((t) => (
                  <button
                    key={t.tier}
                    type="button"
                    role="radio"
                    aria-checked={cat.tier === t.tier}
                    onClick={() => setCat({ ...cat, tier: t.tier })}
                    className={cn(
                      "flex min-w-0 flex-col items-start gap-2 rounded-lg border p-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
                      cat.tier === t.tier ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted",
                    )}
                  >
                    <TierHint tier={t.tier} />
                    <span className="text-xs font-medium">{t.tier} · {t.label}</span>
                    <span className="text-[11px] leading-snug text-muted-foreground">{t.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </FormDialog>

      {/* Patrocinador */}
      <FormDialog wide open={!!sp} onClose={() => setSp(null)} title={sp?.id ? "Editar patrocinador" : "Novo patrocinador"} pending={pending} onSubmit={submitSponsor}>
        {sp && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sp-name">Nome <span className="text-primary">*</span></Label>
                <Input id="sp-name" value={sp.name} aria-invalid={!!errors.name} aria-describedby="sp-name-err" onChange={(e) => setSp({ ...sp, name: e.target.value })} />
                <FieldError id="sp-name-err" msg={errors.name} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sp-cat">Tipo de patrocínio <span className="text-primary">*</span></Label>
                <select id="sp-cat" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={sp.categoryId} onChange={(e) => setSp({ ...sp, categoryId: e.target.value })}>
                  {cats.map((c) => (
                    <option key={c.id} value={c.id}>{c.name.pt}</option>
                  ))}
                </select>
                {draftCategory && <TierHint tier={draftCategory.tier} label />}
                <FieldError id="sp-cat-err" msg={errors.categoryId} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-year-sel">Ano letivo</Label>
              <select id="sp-year-sel" className="h-10 w-full rounded-md border bg-background px-3 text-sm sm:w-48" value={sp.year} onChange={(e) => setSp({ ...sp, year: e.target.value })}>
                {years.map((y) => <option key={y} value={y}>{y}{y === activeYear ? " (no site)" : ""}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sp-url">Website</Label>
              <Input id="sp-url" inputMode="url" placeholder="https://empresa.pt" value={sp.url} aria-invalid={!!errors.url} aria-describedby="sp-url-err" onChange={(e) => setSp({ ...sp, url: e.target.value })} />
              <FieldError id="sp-url-err" msg={errors.url} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <ImageUpload contain label="Logótipo (modo claro) *" folder="sponsors" value={sp.logoLight} onChange={(logoLight) => setSp({ ...sp, logoLight })} />
                <FieldError id="sp-logo-err" msg={errors.logoLight} />
              </div>
              <ImageUpload contain label="Logótipo (modo escuro) — opcional" folder="sponsors" value={sp.logoDark} onChange={(logoDark) => setSp({ ...sp, logoDark })} />
            </div>
            {sp.logoLight && (
              <div className="space-y-1.5">
                <Label>Como o logótipo se vê</Label>
                <LogoPreview light={sp.logoLight} dark={sp.logoDark} />
                {!sp.logoDark && <p className="text-xs text-muted-foreground">Sem versão escura, o site mostra o logótipo sobre um cartão branco no modo escuro.</p>}
              </div>
            )}
            <LocalizedField label="Descrição (opcional)" multiline rows={3} value={sp.description} onChange={(description) => setSp({ ...sp, description })} hint="Só aparece nos tipos de tamanho 1 e 2." />
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2 rounded-lg border p-3 text-sm">
                <Switch checked={sp.visible} onCheckedChange={(visible) => setSp({ ...sp, visible })} /> Visível no site
              </label>
              <label className="flex items-center gap-2 rounded-lg border p-3 text-sm">
                <Switch checked={sp.showOnHome} onCheckedChange={(showOnHome) => setSp({ ...sp, showOnHome })} /> Mostrar na página inicial
              </label>
            </div>
          </>
        )}
      </FormDialog>
    </>
  );
}
