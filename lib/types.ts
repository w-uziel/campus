export type Availability = "present" | "not-present-in-this-source" | "not-yet-fetched" | "unsupported" | "permission-denied" | "parse-error";
export type Source = { scope: string; url: string; capturedAt: string; parserVersion: string; fields: Record<string, Availability> };
export type RecordBase = { id: string; sources: Source[] };
export type Due = { text: string | null; epochSeconds: number | null; iso: string | null; date: string | null; precision: "date" | "minute" | "second" | "unknown"; timeDisplayed: boolean; timezone: string | null; warnings: string[] };
export type Attachment = RecordBase & { ownerId: string; sectionId: string | null; fileName: string; mediaType: string | null; reportedSize: string | null; sourceUrl: string; viewerUrl: string | null; measuredBytes: number | null; sha256: string | null; text: string | null; textState: "not-requested" | "unavailable" | "extracted" };

export type AssignmentStatus =
  | "not-started"
  | "in-progress"
  | "ready"
  | "done"
  | "submitted"
  | "graded";

export type TeacherContact = {
  name: string;
  email?: string;
};

export type Course = {
  id: string;
  name: string;
  shortName: string;
  color: string;
  // A student-selected card border, separate from the source course color.
  cardColor?: string;
  teachers: TeacherContact[];
  room: string | null;
  grade: number | null;
  letter: string | null;
  gradeDisplay?: string;
  icon?: string;
  meeting: string | null;
};

export type Assignment = {
  personal?: boolean;
  notes?: string;
  tagIds?: string[];
  urgent?: boolean;
  important?: boolean;
  id: string;
  courseId: string;
  title: string;
  description: string;
  dueOffset?: number;
  dueTime?: string;
  due?: Due;
  sourceUrl?: string;
  sourceSubmission?: string | null;
  sourceGrade?: string | null;
  sourceCompletion?: "submitted" | "graded" | "exempt" | null;
  gradeExceptions?: string[];
  attachments?: Attachment[];
  categoryId?: string;
  periodId?: string;
  points: number | null;
  score?: number | null;
  dismissed?: boolean;
  status: AssignmentStatus;
  type: "assignment" | "quiz" | "discussion";
};

export type CalendarEvent = {
  id: string;
  courseId: string;
  title: string;
  offset?: number;
  due?: Due;
  time: string;
  type: "event" | "assignment";
};

export type Notification = {
  id: string;
  courseId: string;
  title: string;
  detail: string;
  age: string;
  read: boolean;
  kind: "grade" | "assignment" | "announcement";
};

export type Material = {
  id: string;
  title: string;
  type: "folder" | "file" | "link" | "page" | "assignment";
  children?: Material[];
  // Folder color supplied by the source, as a CSS color (name or hex).
  folderColor?: string;
  // Optional source data for connected materials. Content is plain text.
  url?: string;
  content?: string;
  fileName?: string;
  mimeType?: string;
  // Extracted readable text for binary files such as PDFs, when available.
  clipboardText?: string;
  sourceId?: string;
  originalFile?: boolean;
  availability?: string;
};

export type WidgetId =
  | "notifications"
  | "courses"
  | "upcoming"
  | "grades"
  | "announcements"
  | "calendar"
  | "progress";

export type WidgetConfig = {
  id: WidgetId;
  visible: boolean;
  size: "small" | "medium" | "wide" | "large";
};
