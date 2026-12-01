"use client";

import Link from "next/link";
import { useDemo } from "@/components/demo-provider";
import { gradeLabel } from "@/lib/utils";
import { WhatIfGrades } from "@/components/what-if-grades";
import { ProjectionLabel, ProjectionPreference } from "@/components/grade-planning-provider";
import { GpaCalculator } from "@/components/gpa-calculator";
import { GradeGoalChart } from "@/components/grade-goal-chart";
import { SketchIcon } from "@/components/ui/sketch-icon";

export default function GradesPage() {
  const { courses } = useDemo();
  return (
    <main className="page-shell grades-page">
      <div className="page-heading">
        <div><p className="eyebrow">Current term</p><h1>Grades</h1><p className="page-subtitle">A clear view of your standing in every course.</p></div>
        <a className="button" href="#what-if-grades"><SketchIcon name="sliders" size={15} /> Try a what-if grade</a>
      </div>
      <ProjectionPreference />
      <div className="grade-card-grid">
        {courses.map((course) => (
          <Link key={course.id} href={`/courses/${course.id}/grades`} className="content-card grade-card">
            <p className="course-code">{course.shortName}</p>
            <h2>{course.name}</h2>
            <div className="score-big">{gradeLabel(course)}</div>
            <ProjectionLabel courseId={course.id} />
            <p className="muted-copy">{course.letter} · Current term</p>
            <span className="progress-track"><span className="progress-fill" style={{ width: `${gradeLabel(course)}` }} /></span>
            <span className="text-link grade-card-link">View gradebook <SketchIcon name="arrow-right" size={13} /></span>
          </Link>
        ))}
      </div>
      <div className="gp-stack"><GpaCalculator /><GradeGoalChart /><WhatIfGrades /></div>
    </main>
  );
}
