"use client";

import { Maximize, Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent } from "react";
import type { InvMapShape } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { clamp, inkOn, MARGIN, shapeColor, SNAP, snap } from "./geometry";

type Geo = Pick<InvMapShape, "x" | "y" | "w" | "h">;

type Gesture =
  | { type: "pan"; startX: number; startY: number; vx: number; vy: number; moved: boolean; hit: string | null }
  | { type: "drag"; id: string; mode: "move" | "resize"; sx: number; sy: number; orig: Geo }
  | { type: "pinch"; d0: number; s0: number; anchorX: number; anchorY: number }
  | null;

function ShapeLabel({ s }: { s: InvMapShape }) {
  if (!s.label) return null;
  const sideways = s.h > s.w * 1.4;
  const [along, across] = sideways ? [s.h, s.w] : [s.w, s.h];
  const size = Math.min(22, across * 0.42, (along * 0.9) / (s.label.length * 0.58));
  if (size < 7) return null;
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  return (
    <text x={cx} y={cy} fontSize={size} fill={inkOn(shapeColor(s))} textAnchor="middle" dominantBaseline="central" transform={sideways ? `rotate(-90 ${cx} ${cy})` : undefined} pointerEvents="none" className="select-none font-sans">
      {s.label}
    </text>
  );
}

/**
 * Planta da sala em cm (SVG). Toque/rato: tocar numa forma seleciona; arrastar o fundo
 * desloca; pinça (ou +/−, ou Ctrl+roda) faz zoom. No modo `editing`, arrastar uma forma
 * move-a e o quadrado no canto redimensiona.
 */
export function RoomCanvas({
  width, height, shapes, selectedId, highlighted, counts, editing, label, onSelect, onChange, className,
}: {
  width: number;
  height: number;
  shapes: readonly InvMapShape[];
  selectedId?: string | null;
  highlighted?: ReadonlySet<string>;
  counts?: Readonly<Record<string, number>>;
  editing?: boolean;
  label: string;
  onSelect?: (id: string | null) => void;
  onChange?: (id: string, patch: Geo) => void;
  className?: string;
}) {
  const W = width + MARGIN * 2;
  const H = height + MARGIN * 2;
  const [scale, setScale] = useState(1);
  const [origin, setOrigin] = useState({ x: -MARGIN, y: -MARGIN });
  const [boxPx, setBoxPx] = useState(360);
  const svgRef = useRef<SVGSVGElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture>(null);

  const vw = W / scale;
  const vh = H / scale;
  const vx = clamp(origin.x, -MARGIN, W - MARGIN - vw);
  const vy = clamp(origin.y, -MARGIN, H - MARGIN - vh);
  const cmPerPx = vw / boxPx;

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBoxPx(Math.max(el.getBoundingClientRect().width, 1)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const zoomTo = useCallback(
    (next: number, fx = 0.5, fy = 0.5) => {
      const s = clamp(next, 1, 8);
      // mantém o ponto sob (fx, fy) onde está
      const wx = vx + fx * vw;
      const wy = vy + fy * vh;
      const nvw = W / s;
      const nvh = H / s;
      setScale(s);
      setOrigin({ x: wx - fx * nvw, y: wy - fy * nvh });
    },
    [vx, vy, vw, vh, W, H],
  );

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomTo(scale * Math.exp(-e.deltaY * 0.01), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomTo, scale]);

  const toWorld = (e: { clientX: number; clientY: number }) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: vx + ((e.clientX - r.left) / r.width) * vw, y: vy + ((e.clientY - r.top) / r.height) * vh };
  };
  const dist = () => {
    const [a, b] = [...pts.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  function down(e: RPointerEvent<SVGSVGElement>) {
    svgRef.current?.setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()];
      const mid = { clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 };
      const w = toWorld(mid);
      gesture.current = { type: "pinch", d0: dist() || 1, s0: scale, anchorX: w.x, anchorY: w.y };
      return;
    }
    const target = e.target as Element;
    const id = target.closest("[data-shape]")?.getAttribute("data-shape") ?? null;
    const isHandle = !!target.closest("[data-handle]");
    const shape = id ? shapes.find((s) => s.id === id) : undefined;
    if (editing && shape) {
      onSelect?.(shape.id);
      const w = toWorld(e);
      gesture.current = { type: "drag", id: shape.id, mode: isHandle ? "resize" : "move", sx: w.x, sy: w.y, orig: { x: shape.x, y: shape.y, w: shape.w, h: shape.h } };
    } else {
      gesture.current = { type: "pan", startX: e.clientX, startY: e.clientY, vx, vy, moved: false, hit: id };
    }
  }

  function move(e: RPointerEvent<SVGSVGElement>) {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pinch" && pts.current.size >= 2) {
      const [a, b] = [...pts.current.values()];
      const r = svgRef.current!.getBoundingClientRect();
      const s = clamp((g.s0 * dist()) / g.d0, 1, 8);
      const nvw = W / s;
      const nvh = H / s;
      const fx = ((a.x + b.x) / 2 - r.left) / r.width;
      const fy = ((a.y + b.y) / 2 - r.top) / r.height;
      setScale(s);
      setOrigin({ x: g.anchorX - fx * nvw, y: g.anchorY - fy * nvh });
    } else if (g.type === "pan") {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (!g.moved && Math.hypot(dx, dy) > 6) g.moved = true;
      if (g.moved && scale > 1) setOrigin({ x: g.vx - dx * cmPerPx, y: g.vy - dy * cmPerPx });
    } else if (g.type === "drag") {
      const w = toWorld(e);
      const dx = w.x - g.sx;
      const dy = w.y - g.sy;
      const o = g.orig;
      if (g.mode === "move") {
        onChange?.(g.id, { x: clamp(snap(o.x + dx), 0, width - o.w), y: clamp(snap(o.y + dy), 0, height - o.h), w: o.w, h: o.h });
      } else {
        onChange?.(g.id, { x: o.x, y: o.y, w: clamp(snap(o.w + dx), SNAP * 2, width - o.x), h: clamp(snap(o.h + dy), SNAP * 2, height - o.y) });
      }
    }
  }

  function up(e: RPointerEvent<SVGSVGElement>) {
    const g = gesture.current;
    pts.current.delete(e.pointerId);
    if (g?.type === "pan" && !g.moved && e.type === "pointerup") onSelect?.(g.hit);
    if (pts.current.size === 0 || g?.type !== "pinch") gesture.current = null;
    else if (pts.current.size < 2) gesture.current = null;
  }

  function key(e: KeyboardEvent<SVGGElement>, s: InvMapShape) {
    if (editing) {
      const step = e.shiftKey ? 20 : SNAP;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (d) {
        e.preventDefault();
        onChange?.(s.id, { x: clamp(s.x + d[0], 0, width - s.w), y: clamp(s.y + d[1], 0, height - s.h), w: s.w, h: s.h });
        return;
      }
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect?.(s.id);
    }
  }

  const dim = !!highlighted && highlighted.size > 0;
  const ordered = [...shapes].sort((a, b) => Number(b.kind === "fixture") - Number(a.kind === "fixture"));
  const handle = Math.max(28 * cmPerPx, 14);

  return (
    <div className={cn("relative overflow-hidden rounded-2xl border bg-card", className)}>
      <svg
        ref={svgRef}
        viewBox={`${vx} ${vy} ${vw} ${vh}`}
        role="group"
        aria-label={label}
        className="block h-auto w-full select-none"
        style={{ aspectRatio: `${W} / ${H}`, touchAction: editing || scale > 1 ? "none" : "pan-y" }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <defs>
          <pattern id="room-grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M 50 0 L 0 0 0 50" fill="none" className="stroke-border" strokeWidth="1" />
          </pattern>
        </defs>
        <rect x={0} y={0} width={width} height={height} className="fill-muted/50" />
        {editing && <rect x={0} y={0} width={width} height={height} fill="url(#room-grid)" pointerEvents="none" />}
        <rect x={0} y={0} width={width} height={height} fill="none" className="stroke-foreground/60" strokeWidth={4} pointerEvents="none" />
        {ordered.map((s) => {
          const clickable = editing || s.link !== "";
          const on = highlighted?.has(s.id);
          const n = counts?.[s.id] ?? 0;
          const selected = selectedId === s.id;
          return (
            <g
              key={s.id}
              data-shape={s.id}
              role="button"
              tabIndex={0}
              aria-label={`${s.label || "Forma"}${n ? `, ${n} itens` : ""}${clickable ? "" : ", sem ligação"}`}
              aria-pressed={selected}
              onKeyDown={(e) => key(e, s)}
              className={cn("outline-none", clickable ? "cursor-pointer" : "cursor-default", dim && !on && !selected && "opacity-30", "focus-visible:[&>rect:first-of-type]:stroke-primary")}
            >
              <title>{s.label}</title>
              <rect
                x={s.x} y={s.y} width={s.w} height={s.h} rx={2} fill={shapeColor(s)}
                fillOpacity={s.kind === "fixture" ? 0.7 : 1}
                stroke={selected ? "var(--color-primary)" : on ? "#facc15" : "rgba(0,0,0,.35)"}
                strokeWidth={selected || on ? 5 : 1.5}
                strokeDasharray={s.kind === "fixture" ? "6 4" : undefined}
              />
              <ShapeLabel s={s} />
              {n > 0 && !editing && (
                <g pointerEvents="none">
                  <circle cx={s.x + s.w - 2} cy={s.y + 2} r={12 * Math.max(cmPerPx, 0.6) + 4} className="fill-primary" />
                  <text x={s.x + s.w - 2} y={s.y + 2} textAnchor="middle" dominantBaseline="central" fontSize={(12 * Math.max(cmPerPx, 0.6) + 4) * 1.05} className="fill-primary-foreground font-sans font-semibold">
                    {n > 99 ? "99+" : n}
                  </text>
                </g>
              )}
              {editing && selected && (
                <rect data-handle x={s.x + s.w - handle / 2} y={s.y + s.h - handle / 2} width={handle} height={handle} rx={handle / 4} className="cursor-nwse-resize fill-primary stroke-background" strokeWidth={2} />
              )}
            </g>
          );
        })}
      </svg>
      <div className="absolute right-2 bottom-2 flex flex-col gap-1.5">
        <Button type="button" size="icon" variant="outline" className="size-11 bg-background/90 shadow-sm" onClick={() => zoomTo(scale * 1.5)} aria-label="Aproximar">
          <Plus />
        </Button>
        <Button type="button" size="icon" variant="outline" className="size-11 bg-background/90 shadow-sm" onClick={() => zoomTo(scale / 1.5)} aria-label="Afastar">
          <Minus />
        </Button>
        {scale > 1 && (
          <Button type="button" size="icon" variant="outline" className="size-11 bg-background/90 shadow-sm" onClick={() => { setScale(1); setOrigin({ x: -MARGIN, y: -MARGIN }); }} aria-label="Ver tudo">
            <Maximize />
          </Button>
        )}
      </div>
    </div>
  );
}
