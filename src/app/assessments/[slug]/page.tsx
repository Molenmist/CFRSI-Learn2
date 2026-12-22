import { QuizOverviewView } from "@/components/quiz/quiz-pages";
export const dynamic = "force-dynamic";
export default async function AssessmentOverviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <QuizOverviewView kind="ASSESSMENT" slug={slug} />;
}
