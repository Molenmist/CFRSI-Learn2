"use client";
import { useState } from "react";
import type { CodeListing, Language } from "@/engine/visualization/types";
import { LANGUAGES } from "@/engine/visualization/types";
import { linesFor } from "@/engine/execution/listing";
import { tokenize } from "./highlight";

const LABEL: Record<Language, string> = { pseudocode: "Pseudocode", javascript: "JavaScript", python: "Python" };
const COLOR = { kw: "text-violet-700", str: "text-amber-700", num: "text-sky-700", com: "text-slate-400 italic", fn: "text-emerald-800", plain: "text-slate-800" } as const;

export function CodePanel({ listing, anchor }: { listing: CodeListing; anchor: string }) {
  const [lang, setLang] = useState<Language>("javascript");
  const active = new Set(linesFor(listing, lang, anchor));
  const lines = listing[lang].code.split("\n");
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div role="tablist" aria-label="Code language" className="flex gap-1 border-b border-slate-200 bg-slate-50 p-1.5">
        {LANGUAGES.map((l) => (
          <button key={l} role="tab" aria-selected={lang === l} onClick={() => setLang(l)} className={`rounded-lg px-3 py-1 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ${lang === l ? "bg-brand text-white" : "text-slate-600 hover:bg-slate-100"}`}>{LABEL[l]}</button>
        ))}
      </div>
      <pre className="max-h-[26rem] overflow-auto py-2 text-[13px] leading-6" tabIndex={0} aria-label={`${LABEL[lang]} code, current step highlighted`}>
        <code>
          {lines.map((text, i) => {
            const on = active.has(i + 1);
            return (
              <div key={i} aria-current={on ? "step" : undefined} className={`flex whitespace-pre pr-4 ${on ? "border-l-4 border-brand bg-brand-50" : "border-l-4 border-transparent"}`}>
                <span className="w-10 shrink-0 select-none pr-3 text-right text-xs leading-6 text-slate-400">{i + 1}</span>
                <span>{tokenize(text, lang).map((t, k) => <span key={k} className={COLOR[t.kind]}>{t.text}</span>)}</span>
              </div>
            );
          })}
        </code>
      </pre>
    </div>
  );
}
