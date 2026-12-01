import { CourseOverview } from "@/components/course-overview";
export default async function CourseOverviewPage({params}:{params:Promise<{courseId:string}>}) {
  const {courseId}=await params;return <CourseOverview courseId={courseId}/>;
}
