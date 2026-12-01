"use client";

import Link from "next/link";
import { useDemo } from "./demo-provider";
import { gradeLabel } from "@/lib/utils";
import { ProjectionLabel } from "./grade-planning-provider";
import { CourseNav } from "./course-nav";
import { TeacherContactActions } from "./teacher-contact-actions";
import { SketchIcon } from "./ui/sketch-icon";

export function CourseHeader({ courseId }: { courseId: string }) {
  const { courses } = useDemo();
  const course = courses.find((item) => item.id === courseId);
  if (!course) return null;
  return (
    <>
      <section className="detail-header">
        <div className="course-header-copy">
          <p className="course-code">{course.shortName} / course file</p>
          <div className="course-heading-row">
            <div className="course-title-block">
              <h1>{course.name}</h1>
              <div className="detail-meta"><span>{course.room}</span><span>{course.meeting}</span></div>
            </div>
            <TeacherContactActions teachers={course.teachers} subject={course.name} variant="header" />
          </div>
        </div>
        <Link href={`/courses/${courseId}/grades#what-if-grades`} className="course-header-grade">
          <span>Current grade · Try what-if</span>
          <strong>{gradeLabel(course)}</strong>
          <ProjectionLabel courseId={course.id} />
          <small>{course.letter}<SketchIcon name="arrow-right" size={14} /></small>
        </Link>
      </section>
      <CourseNav courseId={courseId} />
    </>
  );
}
