"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { assignments as originalAssignments, courses as demoCourses, materials as demoMaterials, events as demoEvents, notifications as seededNotifications, gradebooks, gradeHistory } from "@/lib/mock-data";
import type { Assignment, AssignmentStatus, Notification, Course, Material, CalendarEvent } from "@/lib/types";

import { emptyPlanning, planningKey, readPlanning, type TaskPlanning, type TaskPatch, type TaskTag } from "@/lib/task-planning";

type DemoContextValue = {
  planning: TaskPlanning;
  originalAssignments: Assignment[];
  patchTasks: (ids: string[], patch: TaskPatch) => void;
  resetTaskOverrides: (id: string) => void;
  addPersonalTask: (task: Assignment, patch: TaskPatch) => void;
  saveTags: (tags: TaskTag[]) => void;
  setUrgencyHours: (hours: number) => void;
  gradebooks: typeof gradebooks;
  gradeHistory: typeof gradeHistory;
  courses: Course[];
  materials: Record<string, Material[]>;
  events: CalendarEvent[];
  assignments: Assignment[];
  notifications: Notification[];
  courseOrder: string[];
  hydrated: boolean;
  setAssignmentStatus: (id: string, status: AssignmentStatus) => void;
  setAssignmentDismissed: (id: string, dismissed: boolean) => void;
  markNotificationRead: (id: string) => void;
  markAllRead: () => void;
  saveCourseOrder: (courseIds: string[]) => void;
  setCourseCardColor: (courseId: string, color: string | null) => void;
  resetDemo: () => void;
};

const DemoContext = createContext<DemoContextValue | null>(null);
// Merge newly seeded recorded work into task planning without accepting saved scores.
const seededAssignments: Assignment[] = [...originalAssignments, ...gradebooks.flatMap(book => book.entries.filter(e => !originalAssignments.some(a => a.id === e.id)).map(e => ({
  id: e.id, courseId: book.courseId, title: e.title, description: "Recorded demo coursework.", categoryId: e.categoryId, periodId: e.periodId,
  points: e.possible, score: e.earned, status: "graded" as const, type: "assignment" as const, dueOffset: -20,
})))];

const STORAGE_KEY = "campus-demo-v1";
const CARD_COLORS_KEY = "campus-course-card-colors-v1";
const DEFAULT_COURSE_ORDER = demoCourses.map((course) => course.id);

function removeSavedDemo() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage may be unavailable in Safari private browsing or embedded contexts.
  }
}

function normalizeCourseOrder(courseIds?: string[], defaultOrder = DEFAULT_COURSE_ORDER) {
  const availableIds = new Set(defaultOrder);
  const seen = new Set<string>();
  const savedIds = (courseIds ?? []).filter((id) => availableIds.has(id) && !seen.has(id) && seen.add(id));
  return [...savedIds, ...defaultOrder.filter((id) => !seen.has(id))];
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [sourceAssignments, setAssignments] = useState(seededAssignments);
  const [planning, setPlanning] = useState<TaskPlanning>(emptyPlanning);
  const assignments = useMemo(() => [...sourceAssignments, ...planning.personal].map(task => ({ ...task, ...planning.patches[task.id] })), [sourceAssignments, planning]);
  const patchTasks = useCallback((ids: string[], patch: TaskPatch) => setPlanning(previous => ({ ...previous, patches: { ...previous.patches, ...Object.fromEntries(ids.map(id => [id, { ...previous.patches[id], ...patch }])) } })), []);
  const resetTaskOverrides = useCallback((id: string) => setPlanning(previous => { const patch = { ...previous.patches[id] }; delete patch.title; delete patch.courseId; delete patch.due; return { ...previous, patches: { ...previous.patches, [id]: patch } }; }), []);
  const addPersonalTask = useCallback((task: Assignment, patch: TaskPatch) => setPlanning(previous => ({ ...previous, personal: [...previous.personal, task], patches: { ...previous.patches, [task.id]: patch } })), []);
  const saveTags = useCallback((tags: TaskTag[]) => { if (tags.some(tag => !tag.name.trim()) || new Set(tags.map(tag => tag.name.trim().toLowerCase())).size !== tags.length) return; setPlanning(previous => ({ ...previous, tags, patches: Object.fromEntries(Object.entries(previous.patches).map(([id,p]) => [id,{ ...p, tagIds: p.tagIds?.filter(tag => tags.some(t => t.id === tag)) }])) })); }, []);
  const setUrgencyHours = useCallback((hours: number) => { if (Number.isFinite(hours) && hours > 0 && hours <= 8760) setPlanning(p => ({ ...p, urgencyHours: hours })); }, []);
  const [notifications, setNotifications] = useState(seededNotifications);
  const [courseOrder, setCourseOrder] = useState(DEFAULT_COURSE_ORDER);
  const [cardColors, setCardColors] = useState<Record<string, string>>({});
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const task = window.setTimeout(() => {
      try {
        setPlanning(readPlanning(localStorage.getItem(planningKey)));
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const state = JSON.parse(saved) as { assignments?: Assignment[]; notifications?: Notification[]; courseOrder?: string[] };
          if (Array.isArray(state.assignments)) setAssignments(seededAssignments.map(seed => {
            const saved = state.assignments!.find(item => item.id === seed.id);
            const statuses: AssignmentStatus[] = ["not-started", "in-progress", "ready", "done", "submitted", "graded"];
            return { ...seed, status: saved && statuses.includes(saved.status) ? saved.status : seed.status, dismissed: saved?.dismissed === true };
          }));
          if (state.notifications) setNotifications(state.notifications);
          if (state.courseOrder) setCourseOrder(normalizeCourseOrder(state.courseOrder));
        }
      } catch {
        removeSavedDemo();
      }
      try {
        const colors: unknown = JSON.parse(localStorage.getItem(CARD_COLORS_KEY) ?? "{}");
        if (colors && typeof colors === "object" && !Array.isArray(colors)) {
          setCardColors(Object.fromEntries(Object.entries(colors).filter(([id, color]) => demoCourses.some(course => course.id === id) && typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color))));
        }
      } catch { /* Invalid or blocked preferences retain neutral borders. */ }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(task);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ assignments: sourceAssignments, notifications, courseOrder }));
    } catch {
      // Keep the in-memory demo usable when persistence is blocked or full.
    }
  }, [sourceAssignments, notifications, courseOrder, hydrated]);

  useEffect(() => { if (hydrated) { try { localStorage.setItem(planningKey, JSON.stringify(planning)); } catch { /* Retain in-memory planning. */ } } }, [planning, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(CARD_COLORS_KEY, JSON.stringify(cardColors)); } catch { /* In-memory choices remain usable. */ }
  }, [cardColors, hydrated]);
  const setCourseCardColor = useCallback((id: string, color: string | null) => {
    if (!demoCourses.some(course => course.id === id) || (color !== null && !/^#[0-9a-f]{6}$/i.test(color))) return;
    setCardColors(previous => {
      const next = { ...previous };
      if (color === null) delete next[id]; else next[id] = color;
      return next;
    });
  }, []);
  const courses = useMemo(() => demoCourses.map(course => ({ ...course, cardColor: cardColors[course.id] })), [cardColors]);

  const setAssignmentStatus = useCallback((id: string, status: AssignmentStatus) => {
    patchTasks([id], { status, dismissed: false });
  }, [patchTasks]);
  const setAssignmentDismissed = useCallback((id: string, dismissed: boolean) => {
    patchTasks([id], { dismissed });
  }, [patchTasks]);
  const markNotificationRead = useCallback((id: string) => {
    setNotifications((items) => items.map((item) => item.id === id ? { ...item, read: true } : item));
  }, []);
  const markAllRead = useCallback(() => setNotifications((items) => items.map((item) => ({ ...item, read: true }))), []);
  const saveCourseOrder = useCallback((next: string[]) => {
    setCourseOrder(normalizeCourseOrder(next));
  }, []);
  const resetDemo = useCallback(() => {
    setAssignments(seededAssignments);
    setPlanning(p => ({ ...p, patches: Object.fromEntries(Object.entries(p.patches).map(([id, patch]) => { const copy = { ...patch }; delete copy.status; delete copy.dismissed; return [id, copy]; })) }));
    setNotifications(seededNotifications);
    setCourseOrder(DEFAULT_COURSE_ORDER);
    removeSavedDemo();
  }, []);

  const value = useMemo<DemoContextValue>(() => ({ planning, originalAssignments: seededAssignments, patchTasks, resetTaskOverrides, addPersonalTask, saveTags, setUrgencyHours, gradebooks, gradeHistory, courses, materials: demoMaterials, events: demoEvents, assignments, notifications, courseOrder, hydrated, setAssignmentStatus, setAssignmentDismissed, markNotificationRead, markAllRead, saveCourseOrder, setCourseCardColor, resetDemo }), [planning, patchTasks, resetTaskOverrides, addPersonalTask, saveTags, setUrgencyHours, courses, setCourseCardColor, assignments, notifications, courseOrder, hydrated, setAssignmentStatus, setAssignmentDismissed, markNotificationRead, markAllRead, saveCourseOrder, resetDemo]);
  return <DemoContext.Provider value={value}>{hydrated ? children : <main className="page-shell"><p className="muted-copy" role="status">Loading saved School View data…</p></main>}</DemoContext.Provider>;
}

export function useDemo() {
  const context = useContext(DemoContext);
  if (!context) throw new Error("useDemo must be used within DemoProvider");
  return context;
}
