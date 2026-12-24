"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

type Point = { label: string; value: number };

const cfg = (label: string): ChartConfig => ({ value: { label, color: "var(--primary)" } });

/** Barras por dia/semana (zeros incluídos). */
export function BarsChart({ data, label }: { data: Point[]; label: string }) {
  return (
    <ChartContainer config={cfg(label)} className="aspect-auto h-52 w-full">
      <BarChart data={data} margin={{ left: -20, right: 4, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Bar dataKey="value" fill="var(--color-value)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}

/** Linha com área (ex.: subscritores acumulados). */
export function AreaTrend({ data, label }: { data: Point[]; label: string }) {
  const min = Math.min(...data.map((d) => d.value));
  return (
    <ChartContainer config={cfg(label)} className="aspect-auto h-52 w-full">
      <AreaChart data={data} margin={{ left: -20, right: 8, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} domain={[Math.max(0, min - 5), "auto"]} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Area dataKey="value" type="monotone" stroke="var(--color-value)" fill="var(--color-value)" fillOpacity={0.18} strokeWidth={2} />
      </AreaChart>
    </ChartContainer>
  );
}

const FUNNEL_COLORS = ["var(--primary)", "color-mix(in oklab, var(--primary) 75%, var(--background))", "color-mix(in oklab, var(--primary) 55%, var(--background))", "#16a34a", "var(--muted-foreground)"];

/** Barras horizontais do funil de candidaturas. */
export function FunnelChart({ data }: { data: Point[] }) {
  return (
    <ChartContainer config={cfg("Candidaturas")} className="aspect-auto h-52 w-full">
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid horizontal={false} />
        <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={84} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Bar dataKey="value" radius={4}>
          {data.map((_, i) => <Cell key={i} fill={FUNNEL_COLORS[i % FUNNEL_COLORS.length]} />)}
        </Bar>
      </BarChart>
    </ChartContainer>
  );
}
