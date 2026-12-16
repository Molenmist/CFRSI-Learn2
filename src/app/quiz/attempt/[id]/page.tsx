import { AttemptPageView } from "@/components/quiz/quiz-pages";
export const dynamic = "force-dynamic";
export default async function QuizAttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AttemptPageView kind="QUIZ" id={id} />;
}
