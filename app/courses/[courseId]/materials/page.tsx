import { CourseMaterials } from "@/components/course-overview";
export default async function MaterialsPage({params}:{params:Promise<{courseId:string}>}) {
  const {courseId}=await params;return <CourseMaterials courseId={courseId}/>;
}
