import type { Assignment, AssignmentStatus, CalendarEvent, Course, Material, Notification } from "./types";

export interface SchoologyService {
  // Course teachers are returned in Schoology display order. Profile email
  // data may be absent when a teacher has not exposed a school address.
  getCourses(): Promise<Course[]>;
  getAssignments(): Promise<Assignment[]>;
  updateAssignmentStatus(id: string, status: AssignmentStatus): Promise<void>;
  getCalendarEvents(): Promise<CalendarEvent[]>;
  getMaterials(courseId: string): Promise<Material[]>;
  getNotifications(): Promise<Notification[]>;
  markNotificationRead(id: string): Promise<void>;
}

// Contract for the future Schoology app integration. School View currently uses demo
// data. Status methods represent local planning only; they must never imply a
// Schoology submission or a remote notification update.

// A future read-only adapter must provide complete GradebookSnapshot values from
// lib/grades/types.ts: stable entry/category/period/final IDs, source identity,
// score bounds and increments, exceptions, item/category/period/final weights,
// missing/empty/drop/tie/extra-credit/rounding rules, source precision and scales.
// GPA credits/levels and timestamped GradeObservation provenance remain explicit.
// Unknown rules or incomplete baselines must set complete=false; reported grades
// remain visible while projections are unavailable. No grade-write API belongs here.
export interface ReadonlyGradebookSource {
  getGradebooks(): Promise<readonly import("./grades/types").GradebookSnapshot[]>;
  getGradeHistory(): Promise<readonly import("./grades/types").GradeObservation[]>;
}
