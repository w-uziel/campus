"use client";
import Link from "next/link";
import { useDemo } from "./demo-provider";
import { CourseHeader } from "./course-header";

export function CourseBoundary({ courseId, children }: { courseId:string;children:React.ReactNode }) {
  const { courses }=useDemo();
  if(!courses.some(c=>c.id===courseId))return <main className="page-shell"><div className="empty">Course is unavailable. <Link href="/courses">Back to courses</Link>.</div></main>;
  return <main className="page-shell"><CourseHeader courseId={courseId}/>{children}</main>;
}
