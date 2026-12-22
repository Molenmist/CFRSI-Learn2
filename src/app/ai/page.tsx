import { pageUser } from "@/lib/page-auth";
import { aiStatus } from "@/lib/ai/service";
import { prisma } from "@/lib/prisma";
import { lockedProblemIds } from "@/lib/problems";
import { AiAssistant } from "@/components/ai-assistant";

export const dynamic = "force-dynamic";

export default async function AiPage() {
  await pageUser();
  const status = aiStatus();
  const locked = await lockedProblemIds();
  const problems = status.configured ? await prisma.problem.findMany({ where: { published: true, ...(locked.length ? { id: { notIn: locked } } : {}) }, orderBy: { title: "asc" }, select: { slug: true, title: true } }) : [];
  return (
    <div className="space-y-5">
      <header><h1 className="text-2xl font-bold">Your learning assistant</h1><p className="mt-1 text-sm text-slate-500">Explain concepts and errors, get progressive hints, review code, explain complexity, generate quizzes, plan your study, and practise interviews.</p></header>
      <AiAssistant configured={status.configured} provider={status.configured ? status.provider : undefined} limits={status.configured ? status.limits : undefined} problems={problems} />
    </div>
  );
}
