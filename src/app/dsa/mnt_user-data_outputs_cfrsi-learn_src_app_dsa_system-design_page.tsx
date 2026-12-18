import { CourseHome } from "../_components/CourseHome";
import { SD_COURSE } from "../_lib/sd/course";

export default function SystemDesignPage() {
  return <CourseHome course={SD_COURSE} other={{ href: "/dsa", label: "Looking for data structures and algorithms? Open AlgoOrbit" }} />;
}
