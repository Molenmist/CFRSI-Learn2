import Link from "next/link";
import { LearnCatalog } from "@/components/interactive-hub";
export default function LearnPage(){return <div className="space-y-5"><div className="flex flex-wrap gap-2"><Link href="/quiz" className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold">Take a knowledge quiz →</Link><Link href="/playground" className="rounded-lg border bg-white px-3 py-2 text-xs font-semibold">Open code playground →</Link></div><LearnCatalog/></div>}
