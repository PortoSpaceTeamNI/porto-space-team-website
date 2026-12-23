"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { NewsletterCard } from "@/components/site/newsletter-card";

export type BrowserIssue = {
  id: string;
  number: number;
  title: string;
  date: string;
  pdfUrl: string;
  previewUrl: string | null;
  months: string[];
};
export type BrowserYear = { key: string; label: string; issues: BrowserIssue[] };

/** Etiquetas por ano letivo; abre no ano atual (ou no mais recente que tenha edições). */
export function NewsletterBrowser({
  years,
  initial,
  readLabel,
  ariaLabel,
}: {
  years: BrowserYear[];
  initial: string;
  readLabel: string;
  ariaLabel: string;
}) {
  const [active, setActive] = useState(initial);
  const current = years.find((y) => y.key === active) ?? years[0];
  const latestId = years[0]?.issues[0]?.id;

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={ariaLabel}>
        {years.map((y) => (
          <button
            key={y.key}
            type="button"
            role="tab"
            aria-selected={y.key === current.key}
            onClick={() => setActive(y.key)}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              y.key === current.key ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {y.label}
          </button>
        ))}
      </div>
      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4" role="tabpanel">
        {current.issues.map((n) => (
          <li key={n.id}>
            <NewsletterCard
              number={n.number}
              featured={n.id === latestId}
              title={n.title}
              date={n.date}
              pdfUrl={n.pdfUrl}
              previewUrl={n.previewUrl}
              readLabel={readLabel}
              months={n.months}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
