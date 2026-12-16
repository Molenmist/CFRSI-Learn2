import { QuizOverviewView } from "@/components/quiz/quiz-pages";
export const dynamic = "force-dynamic";
export default async function QuizOverviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <QuizOverviewView kind="QUIZ" slug={slug} />;
}
