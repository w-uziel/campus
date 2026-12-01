"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import type { AssignmentStatus } from "@/lib/types";
import { assignmentStatusLabel, dueLabel, isArchived, urgency, pointsLabel } from "@/lib/utils";
import { useDemo } from "./demo-provider";
import { TeacherContactActions } from "./teacher-contact-actions";
import { AssignmentDismiss } from "./ui/assignment-dismiss";
import { AssignmentDone } from "./ui/assignment-done";
import { SketchIcon } from "./ui/sketch-icon";

import { TaskTagLabels } from "./task-tag-labels";
import { TaskEditor } from "./task-editor";

const activeStatuses: AssignmentStatus[] = ["not-started", "in-progress", "ready", "submitted", "graded"];

export function AssignmentDetail({ assignmentId }: { assignmentId: string }) {
  const { assignments, courses, setAssignmentStatus, setAssignmentDismissed } = useDemo();
  const assignment = assignments.find((item) => item.id === assignmentId);
  const [editing, setEditing] = useState(false);
  const [response, setResponse] = useState("");
  const [files, setFiles] = useState<string[]>([]);
  const [sent, setSent] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  if (!assignment) return <div className="empty">Assignment not found.</div>;

  const course = courses.find((item) => item.id === assignment.courseId) ?? { name: "Personal", teachers: [] };

  function submit() {
    setAssignmentStatus(assignment!.id, "submitted");
    setSent(true);
  }

  return (
    <main className="page-shell">
      <Link href="/assignments" className="text-link back-link"><SketchIcon name="arrow-left" size={14} /> Back to assignments</Link>
      <div className={`page-heading assignment-page-heading ${urgency(assignment) === "overdue" ? "assignment-overdue" : ""}`}>
        <div>
          <p className="eyebrow">{course.name}</p>
          <h1>{assignment.title}</h1>
          <TaskTagLabels assignment={assignment} />
          <p className="page-subtitle">{dueLabel(assignment)}{!assignment.personal && ` · ${pointsLabel(assignment.points, "points")}`}</p>
          {course.teachers.length > 0 && <TeacherContactActions teachers={course.teachers} subject={assignment.title} variant="detail" />}
        </div>
        <div className="assignment-detail-actions">
          <AssignmentDone id={assignment.id} status={assignment.status} title={assignment.title} />
          <span className="done-label">{isArchived(assignment) ? "Archived" : "Mark done"}</span>
          <select
            aria-label={`Status for ${assignment.title}`}
            className={`select status-select status-${assignment.status}`}
            value={assignment.status}
            onChange={(event) => {
              const next = event.target.value as AssignmentStatus;
              setAssignmentStatus(assignment.id, next);
            }}
          >
            {(assignment.personal ? ["not-started", "in-progress", "ready", "done"] as AssignmentStatus[] : [...activeStatuses.filter(state => state !== "submitted" && state !== "graded"), "done", ...(assignment.status === "submitted" ? ["submitted"] : []), ...(assignment.status === "graded" ? ["graded"] : [])] as AssignmentStatus[]).map((state) => <option key={state} value={state}>{assignmentStatusLabel(state)}</option>)}
          </select>
          {assignment.dismissed ? <button className="button ghost" onClick={() => setAssignmentDismissed(assignment.id, false)}>Restore</button> : <AssignmentDismiss assignment={assignment} />}
        </div>
      </div>
      <button className="button" onClick={() => setEditing(!editing)}>Edit personal details</button>
      {editing && <TaskEditor task={assignment} onClose={() => setEditing(false)} />}
      {!assignment.personal && assignment.notes && <p className="reading-copy">{assignment.notes}</p>}
      <div className="content-grid">
        <section className="content-card">
          <div className="content-card-header"><h2>{assignment.personal ? "Personal notes" : "Instructions"}</h2></div>
          <div className="content-card-body">
            <p className="reading-copy">{assignment.personal ? assignment.notes || "No notes yet. Add them with Edit personal details." : assignment.description || "Instructions are unavailable."}</p>
            {!assignment.personal && <div className="announcement submission-note">
              <strong>Submission notes</strong>
              <p>Attach supporting files if needed. This mock submission is not uploaded or saved after you leave this page.</p>
            </div>}
            {assignment.attachments?.map(a => <p key={a.id}><a className="text-link" href={a.sourceUrl} target="_blank" rel="noreferrer">{a.fileName}</a> · {a.reportedSize ?? "Size unmeasured"}</p>)}
          </div>
        </section>
        {!assignment.personal && <aside className="content-card submission-box">
          <div className="content-card-header"><h2>Your submission</h2></div>
          <div className="content-card-body">
            {sent ? (
              <div className="empty"><SketchIcon name="send" size={28} /><strong>Submitted for demo</strong>This status is saved locally, but your response and attachments are not.</div>
            ) : (
              <>
                <textarea value={response} onChange={(event) => setResponse(event.target.value)} placeholder="Write a response…" />
                <input ref={input} hidden type="file" multiple onChange={(event) => setFiles(Array.from(event.target.files ?? []).map((file) => file.name))} />
                <button className="file-drop" onClick={() => input.current?.click()}><SketchIcon name="upload" size={22} /><span>Choose mock attachments</span></button>
                {files.map((file) => <div key={file} className="assignment-row attached-file"><SketchIcon name="paperclip" size={14} /><span className="assignment-title">{file}</span></div>)}
                <button className="button primary submit-button" disabled={!response.trim() && !files.length} onClick={submit}><SketchIcon name="send" size={14} /> Submit</button>
              </>
            )}
          </div>
        </aside>}
      </div>
    </main>
  );
}
