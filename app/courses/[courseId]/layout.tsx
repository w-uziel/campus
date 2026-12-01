import { CourseBoundary } from "@/components/course-boundary";

export default async function CourseLayout({ children, params }: { children: React.ReactNode; params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  return <CourseBoundary courseId={courseId}>{children}</CourseBoundary>;
}
