import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { Course } from "@/lib/types";
import { SketchIcon } from "./ui/sketch-icon";

type CourseCardProps = {
  course: Course;
  dragHandle?: ReactNode;
  variant?: "dashboard" | "directory";
};

export function CourseCard({ course, dragHandle, variant = "directory" }: CourseCardProps) {
  const teacherNames = course.teachers.map((teacher) => teacher.name).join(" · ");
  return (
    <article className={`course-card course-card-${variant}`} style={course.cardColor ? { "--course-card-color": course.cardColor } as CSSProperties : undefined}>
      {dragHandle}
      <Link href={`/courses/${course.id}`} className="course-card-link">
        <div className="course-card-title">
          <h3 className="course-name">{course.name}</h3>
          {variant === "directory" && <SketchIcon className="course-arrow" name="arrow-up-right" size={20} />}
        </div>
        <div className="course-card-teacher-summary">
          <span>{course.teachers.length === 1 ? "Teacher" : "Teachers"}</span>
          <strong>{teacherNames || "Teacher information unavailable"}</strong>
        </div>
      </Link>
    </article>
  );
}
