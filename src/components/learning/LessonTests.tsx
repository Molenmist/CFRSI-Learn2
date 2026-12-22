"use client";
import { getAlgorithmLesson, type AlgorithmLesson } from "@/content/dsa/algorithms";
import { checkTestCase as check } from "@/content/dsa/check";

export function LessonTests({ slug }: { slug: string }) {
  const lesson = getAlgorithmLesson(slug);
  if (!lesson) return null;
  const rows = lesson.testCases.map((c) => ({ c, r: check(slug, c) }));
  const passed = rows.filter((x) => x.r.ok).length;
  const arr: NonNullable<AlgorithmLesson["inputs"]> | null = lesson.kind === "array" ? lesson.inputs ?? {} : null;
  const ops = arr ? !!arr.ops : lesson.kind === "slots" || lesson.kind === "list" || lesson.kind === "tree" || lesson.kind === "heap";
  const graph = lesson.kind === "graph";
  const word = arr?.numbers === false;
  const targetHeader = lesson.kind === "search" ? "Target" : arr?.target;
  return (
    <section aria-labelledby="tests-title" className="rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
      <h2 id="tests-title" className="text-lg font-bold">Test cases <span className="ml-2 text-sm font-semibold text-slate-500">{passed}/{rows.length} pass</span></h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead><tr className="border-b border-slate-200 text-slate-500">
            <th className="py-1 pr-3">{graph ? "Graph" : lesson.kind === "slots" ? "Capacity" : lesson.kind === "tree" ? "Start" : word ? "Word" : "Input"}</th>{graph && lesson.needsStart && <th className="pr-3">From</th>}{targetHeader && <th className="pr-3">{targetHeader}</th>}{ops && <th className="pr-3">Operations</th>}<th className="pr-3">Result</th><th className="pr-3">Expected</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map(({ c, r }, i) => (
              <tr key={i} className="border-b border-slate-100 align-top font-mono">
                <td className="py-1.5 pr-3">{graph ? c.graph : lesson.kind === "slots" ? c.capacity : lesson.kind === "tree" ? "(empty tree)" : word ? c.text : `[${c.input.join(", ")}]`}</td>{graph && lesson.needsStart && <td className="pr-3">{c.start}</td>}{targetHeader && <td className="pr-3">{c.target}</td>}{ops && <td className="pr-3">{c.ops || "(none)"}</td>}
                <td className="pr-3">{r.got}</td><td className="pr-3">{r.want}</td>
                <td className={r.ok ? "font-bold text-emerald-700" : "font-bold text-rose-700"}>{r.ok ? "Pass" : "Fail"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
