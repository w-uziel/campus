import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Assignment } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function dateFromOffset(offset: number, time = "11:59 PM") {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return `${date.toISOString().slice(0, 10)}T${to24Hour(time)}:00`;
}

function to24Hour(time: string) {
  const [clock, period] = time.split(" ");
  const [rawHour, minute] = clock.split(":").map(Number);
  let hour = rawHour;
  if (period === "PM" && hour !== 12) hour += 12;
  if (period === "AM" && hour === 12) hour = 0;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function dueDate(assignment: Assignment) {
  if (assignment.due) {
    if (assignment.due.timeDisplayed && assignment.due.iso && !assignment.due.warnings.length) return new Date(assignment.due.iso);
    if (assignment.due.date) return new Date(`${assignment.due.date}T12:00:00`);
    return new Date(NaN);
  }
  if (assignment.dueOffset === undefined) return new Date(NaN);
  return new Date(dateFromOffset(assignment.dueOffset, assignment.dueTime));
}

export function dueLabel(assignment: Assignment) {
  if (assignment.due) return assignment.due.text?.replace(/^Due:?\s*/i, "").replace(/\s+at\s*$/, "") || "Deadline unavailable";
  const date = dueDate(assignment);
  if ((assignment.dueOffset ?? 0) < 0) {
    const days = Math.abs(assignment.dueOffset!);
    return `${days} day${days === 1 ? "" : "s"} overdue`;
  }
  if (assignment.dueOffset === 0) return `Today, ${assignment.dueTime}`;
  if (assignment.dueOffset === 1) return `Tomorrow, ${assignment.dueTime}`;
  return `${date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}, ${assignment.dueTime}`;
}

export function isArchived(assignment: Assignment) {
  return Boolean(assignment.dismissed || assignment.sourceCompletion) || assignment.status === "done" || assignment.status === "submitted" || assignment.status === "graded";
}

export function completionLabel(assignment: Assignment) {
  if (assignment.dismissed) return "Not doing";
  if (assignment.status === "done") return "Done locally";
  if (assignment.sourceCompletion) return {submitted:"Submitted in Schoology",graded:"Graded in Schoology",exempt:"Exempt in Schoology"}[assignment.sourceCompletion];
  return assignmentStatusLabel(assignment.status);
}

export function deadlineOffset(assignment: Assignment) {
  if (!assignment.due) return assignment.dueOffset ?? Infinity;
  const date = dueDate(assignment);
  if (!Number.isFinite(date.getTime())) return Infinity;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const day = new Date(date); day.setHours(0, 0, 0, 0);
  return Math.round((day.getTime() - today.getTime()) / 86400000);
}
export function compareDue(a: Assignment, b: Assignment) { return (dueDate(a).getTime() || Infinity) - (dueDate(b).getTime() || Infinity); }
export function compareUpcoming(a: Assignment, b: Assignment) {
  return Number(urgency(a) === "overdue") - Number(urgency(b) === "overdue") || compareDue(a, b);
}
export function pointsLabel(points: number | null, suffix = "pts") { return points === null ? "Points unavailable" : `${points} ${suffix}`; }
export function gradeLabel(course: import("./types").Course) { return course.gradeDisplay ?? (course.grade === null ? "Unavailable" : `${course.grade}%`); }

export function urgency(assignment: Assignment) {
  const offset = deadlineOffset(assignment);
  if (offset < 0 && !isArchived(assignment)) return "overdue";
  if (offset === 0) return "today";
  if (offset <= 7) return "week";
  return "later";
}

export function assignmentStatusLabel(status: Assignment["status"]) {
  return {
    "not-started": "Not started",
    "in-progress": "In progress",
    ready: "Ready to submit",
    done: "Done locally",
    submitted: "Submitted",
    graded: "Graded",
  }[status];
}
