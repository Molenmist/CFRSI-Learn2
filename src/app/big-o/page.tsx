import Link from "next/link";
import type { Metadata } from "next";
import { ALGORITHM_LESSONS } from "@/content/dsa/algorithms";
import { BigOLab } from "@/components/learning/BigOLab";

export const metadata: Metadata = { title: "Big-O lab · CFRSI Learn" };

export default function BigOPage() {
  return (
    <div className="space-y-5">
      <header className="max-w-3xl">
        <h1 className="text-2xl font-bold">Big-O lab</h1>
        <p className="mt-1 text-sm leading-6 text-slate-600">Big-O describes how an algorithm&apos;s work grows as its input grows. It ignores constant factors and small inputs, so it tells you which algorithm wins at scale, not which one is faster on ten items.</p>
      </header>
      <BigOLab />
      <section className="rounded-2xl border border-slate-200 bg-white p-4 md:p-5" aria-labelledby="cases">
        <h2 id="cases" className="text-lg font-bold">Best, average and worst case</h2>
        <p className="mt-1 text-sm text-slate-600">The same algorithm can behave differently depending on its input. Open a lesson to watch each case play out.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="py-1 pr-3">Algorithm</th><th className="pr-3">Best</th><th className="pr-3">Average</th><th className="pr-3">Worst</th><th>Extra space</th></tr></thead>
            <tbody>{ALGORITHM_LESSONS.map((l) => (
              <tr key={l.slug} className="border-b border-slate-100 align-top"><td className="py-1.5 pr-3"><Link href={`/dsa/${l.slug}`} className="font-semibold text-brand">{l.title}</Link></td>
                <td className="pr-3 font-mono">{l.complexity.best}</td><td className="pr-3 font-mono">{l.complexity.average}</td><td className="pr-3 font-mono">{l.complexity.worst}</td><td className="font-mono">{l.complexity.space}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
