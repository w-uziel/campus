"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Assignment, AssignmentStatus, Course } from "@/lib/types";
import { assignmentStatusLabel, completionLabel, dueLabel, isArchived, urgency, compareDue } from "@/lib/utils";
import { useDemo } from "./demo-provider";
import { TeacherContactActions } from "./teacher-contact-actions";
import { AssignmentDismiss } from "./ui/assignment-dismiss";
import { AssignmentDone } from "./ui/assignment-done";
import { SketchIcon } from "./ui/sketch-icon";

import { TaskWorkspace } from "./task-workspace";

const urgencyGroups = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "later", label: "Later" },
  { id: "overdue", label: "Overdue" },
];

const activeStatuses: AssignmentStatus[] = ["not-started", "in-progress", "ready", "submitted"];
const allStatuses: AssignmentStatus[] = ["not-started", "in-progress", "ready", "submitted", "graded"];

type AssignmentRowProps = {
  assignment: Assignment;
  course: Course;
  groupId?: string;
  completed?: boolean;
  showTeacherContacts: boolean;
  onStatusChange: (id: string, status: AssignmentStatus) => void;
};

function AssignmentRow({ assignment, course, groupId, completed = false, showTeacherContacts, onStatusChange }: AssignmentRowProps) {
  const { setAssignmentDismissed } = useDemo();
  const rowClass = completed ? "completed-assignment-row" : "assignment-list-row";
  return (
    <div className={`assignment-row ${rowClass} ${groupId === "overdue" ? "assignment-overdue" : ""} ${showTeacherContacts ? "has-teachers" : ""}`}>
      {assignment.dismissed ? <span aria-hidden="true">—</span> : <AssignmentDone id={assignment.id} status={assignment.status} title={assignment.title} />}
      <Link className="assignment-main-link" href={`/assignments/${assignment.id}`}>
        <span className="assignment-title">{assignment.title}</span>
        <span className="assignment-meta">
          {course.name} · {completed ? completionLabel(assignment) : dueLabel(assignment)}
        </span>
      </Link>
      {showTeacherContacts ? <TeacherContactActions teachers={course.teachers} subject={assignment.title} variant="row" /> : null}
      {completed ? (
        null
      ) : (
        <>
          <select
            aria-label={`Status for ${assignment.title}`}
            className={`select status-select status-${assignment.status}`}
            value={assignment.status}
            onChange={(event) => {
              const next = event.target.value as AssignmentStatus;
              onStatusChange(assignment.id, next);
            }}
          >
            {(assignment.sourceUrl ? ["not-started", "in-progress", "ready", "done"] as AssignmentStatus[] : activeStatuses).map((state) => <option key={state} value={state}>{assignmentStatusLabel(state)}</option>)}
          </select>
          <span className={`status-pill ${groupId === "overdue" ? "overdue" : ""}`}>
            {groupId === "overdue" ? "Overdue" : assignment.type}
          </span>
        </>
      )}
      {assignment.dismissed ? <button className="button ghost assignment-restore" onClick={() => setAssignmentDismissed(assignment.id, false)}>Restore</button> : <AssignmentDismiss assignment={assignment} />}
    </div>
  );
}

type AssignmentListProps = {
  courseId?: string;
  compact?: boolean;
  showTeacherContacts?: boolean;
};

function LegacyAssignmentList({ courseId, compact = false, showTeacherContacts = false }: AssignmentListProps) {
  const { assignments, courses, setAssignmentStatus } = useDemo();
  const [view, setView] = useState<"active" | "archive">("active");
  const [query, setQuery] = useState("");
  const [selectedCourse, setSelectedCourse] = useState(courseId ?? "all");
  const [status, setStatus] = useState("all");
  const filtered = useMemo(() => assignments.filter((item) => {
    return (selectedCourse === "all" || item.courseId === selectedCourse) &&
      (status === "all" || item.status === status) &&
      item.title.toLowerCase().includes(query.toLowerCase());
  }).sort((a, b) => compareDue(a, b)), [assignments, selectedCourse, status, query]);
  const complete = filtered.filter((item) => isArchived(item));

  return (
    <div>
      <div className="segmented assignment-view-switch" aria-label="Assignment view">
        <button aria-pressed={view === "active"} className={view === "active" ? "active" : ""} onClick={() => { setView("active"); setStatus("all"); }}>Active</button>
        <button aria-pressed={view === "archive"} className={view === "archive" ? "active" : ""} onClick={() => { setView("archive"); setStatus("all"); }}>Archive ({assignments.filter((item) => isArchived(item) && (selectedCourse === "all" || item.courseId === selectedCourse)).length})</button>
      </div>
      {!compact ? (
        <div className="filter-bar">
          <label className="search-box assignment-search">
            <SketchIcon name="search" size={14} />
            <input aria-label="Search assignments" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search assignments" />
          </label>
          <select className="select" value={selectedCourse} onChange={(event) => setSelectedCourse(event.target.value)}>
            <option value="all">All courses</option>
            {courses.map((course) => <option key={course.id} value={course.id}>{course.name}</option>)}
          </select>
          <select className="select" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            {allStatuses.map((item) => <option key={item} value={item}>{assignmentStatusLabel(item)}</option>)}
          </select>
        </div>
      ) : null}
      <section className="content-card">
        <div className="content-card-body">
          {!(view === "archive" ? complete : filtered.filter((item) => !isArchived(item))).length && <div className="empty">{view === "archive" ? "No archived assignments. Completed, submitted, and dismissed work will appear here." : "No active assignments match this view."}</div>}
          {view === "active" && urgencyGroups.map((group) => {
            const items = filtered.filter((item) => urgency(item) === group.id && !isArchived(item));
            if (!items.length) return null;

            return (
              <div className="list-section" key={group.id}>
                <p className={`section-label ${group.id === "overdue" ? "overdue" : ""}`}>{group.label}</p>
                {items.map((item) => {
                  const course = courses.find((entry) => entry.id === item.courseId);
                  const displayCourse = course ?? { id: "", name: "Personal", shortName: "Personal", color: "", teachers: [], room: null, grade: null, letter: null, meeting: null };
                  return (
                    <AssignmentRow
                      assignment={item}
                      course={displayCourse}
                      groupId={group.id}
                      key={item.id}
                      onStatusChange={setAssignmentStatus}
                      showTeacherContacts={showTeacherContacts}
                    />
                  );
                })}
              </div>
            );
          })}
          {view === "archive" && complete.length > 0 ? (
            <div className="list-section">
              <p className="section-label">Archive</p>
              {complete.map((item) => {
                const course = courses.find((entry) => entry.id === item.courseId);
                  const displayCourse = course ?? { id: "", name: "Personal", shortName: "Personal", color: "", teachers: [], room: null, grade: null, letter: null, meeting: null };
                return (
                  <AssignmentRow
                    assignment={item}
                    completed
                    course={displayCourse}
                    key={item.id}
                    onStatusChange={setAssignmentStatus}
                    showTeacherContacts={showTeacherContacts}
                  />
                );
              })}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

export function AssignmentList(props: AssignmentListProps) { return props.compact ? <LegacyAssignmentList {...props} /> : <TaskWorkspace courseId={props.courseId} showTeacherContacts={props.showTeacherContacts} />; }
