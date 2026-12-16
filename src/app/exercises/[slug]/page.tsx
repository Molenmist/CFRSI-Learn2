import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { getPublicExercise, isExerciseCompleted } from "@/lib/exercises/service";
import { ExerciseRunner } from "@/components/exercise-runner";

export const dynamic = "force-dynamic";

export default async function ExercisePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const exercise = await getPublicExercise(slug);
  if (!exercise) notFound();
  const user = await getSessionUser();
  const done = user ? await isExerciseCompleted(user.id, slug) : false;
  return (
    <div className="space-y-5">
      <Link href="/exercises" className="text-xs font-bold text-[#176b54]">← All exercises</Link>
      <h1 className="text-2xl font-bold">{exercise.title}</h1>
      {!user && <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600"><Link href="/login" className="font-semibold text-[#176b54]">Log in</Link> to check your answers and save progress.</p>}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <ExerciseRunner slug={exercise.slug} checkMode={exercise.checkMode} starterCode={exercise.starterCode} fields={exercise.fields} language={exercise.language} instructions={exercise.instructions} initiallyDone={done} />
      </div>
    </div>
  );
}
