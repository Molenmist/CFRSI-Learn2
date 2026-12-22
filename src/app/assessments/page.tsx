import { QuizListView } from "@/components/quiz/quiz-pages";
export const dynamic = "force-dynamic";
export default function AssessmentsPage() {
  return <QuizListView kind="ASSESSMENT" />;
}
