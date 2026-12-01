"use client";

import Link from "next/link";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMemo } from "react";
import { defaultWidgets } from "@/lib/mock-data";
import type { Course, WidgetConfig, WidgetId } from "@/lib/types";
import { dueLabel, isArchived, urgency, gradeLabel } from "@/lib/utils";
import { CourseCard } from "./course-card";
import { ProjectionLabel } from "./grade-planning-provider";
import { TaskTagLabels } from "./task-tag-labels";
import { useDemo } from "./demo-provider";
import { useTheme } from "./theme-provider";
import { AssignmentDismiss } from "./ui/assignment-dismiss";
import { AssignmentDone } from "./ui/assignment-done";
import { SketchIcon, type SketchIconName } from "./ui/sketch-icon";

const widgetNames: Record<WidgetId, string> = {
  notifications: "Notifications",
  courses: "Courses",
  upcoming: "Upcoming",
  grades: "Grades",
  announcements: "Announcements",
  calendar: "Mini calendar",
  progress: "Assignment progress",
};
export function Dashboard() {
  return (
    <main className="page-shell">
      <div className="dashboard-grid">
        <DashboardWidget config={getWidgetConfig("notifications")} />
        <DashboardWidget config={getWidgetConfig("courses")} />
        <div className="dashboard-sidebar">
          <DashboardWidget config={getWidgetConfig("upcoming")} />
          <DashboardWidget config={getWidgetConfig("grades")} />
        </div>
      </div>
    </main>
  );
}

function getWidgetConfig(id: WidgetId) {
  return defaultWidgets.find((widget) => widget.id === id)!;
}

function DashboardWidget({ config }: { config: WidgetConfig }) {
  return (
    <section data-widget={config.id} className={`widget ${config.size}`}>
      {config.id === "notifications" ? <NotificationStrip /> : <>
        <header className="widget-header"><div><div className="widget-title">{widgetIcon(config.id)}{widgetNames[config.id]}</div></div></header>
        <WidgetContent id={config.id} />
      </>}
    </section>
  );
}

function widgetIcon(id: WidgetId) {
  const icon: Record<WidgetId, SketchIconName> = { notifications: "bell", courses: "book", upcoming: "gauge", grades: "chart", announcements: "megaphone", calendar: "calendar", progress: "check" };
  return <SketchIcon name={icon[id]} size={16} />;
}

function WidgetContent({ id }: { id: WidgetId }) {
  if (id === "courses") return <CoursesWidget />;
  if (id === "upcoming") return <UpcomingWidget />;
  if (id === "grades") return <GradesWidget />;
  if (id === "announcements") return <AnnouncementsWidget />;
  if (id === "calendar") return <MiniCalendarWidget />;
  if (id === "progress") return <ProgressWidget />;
  return null;
}

function NotificationStrip() {
  const { notifications } = useDemo();
  const unread = notifications.filter((item) => !item.read);
  const latest = unread[0] ?? notifications[0];
  const content = <><div className="unread-count"><span className="unread-number">{unread.length}</span><span><strong>Unread</strong><small>notifications</small></span></div><div className="recent-note"><strong>{latest?.title ?? "Notifications unavailable"}</strong><span>{latest?.detail ?? "No recent course updates."}</span></div><span className="text-link">View all <SketchIcon name="arrow-right" size={13} /></span>{unread.length > 0 && <span className="notification-alert-mark" aria-hidden="true">!</span>}</>;
  return <Link href="/notifications" className="notification-strip notification-strip-link">{content}</Link>;
}

function CoursesWidget() {
  const { courses, courseOrder, saveCourseOrder } = useDemo();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 7 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const orderedCourses = courseOrder.map((id) => courses.find((course) => course.id === id)).filter((course): course is Course => Boolean(course));

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = courseOrder.indexOf(String(active.id));
    const to = courseOrder.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    saveCourseOrder(arrayMove(courseOrder, from, to));
  }

  return (
    <div className="widget-body">
      <p className="course-order-hint"><SketchIcon name="grid" size={13} /> Drag the corner handles to reorder courses</p>
      <DndContext id="dashboard-course-order" sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={courseOrder} strategy={rectSortingStrategy}>
          <div className="course-grid dashboard-course-grid">
            {orderedCourses.map((course) => <SortableCourseCard key={course.id} course={course} />)}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
}

function SortableCourseCard({ course }: { course: Course }) {
  const { coolness, visualStyle } = useTheme();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: course.id,
    transition: coolness === "alive" && visualStyle !== "professional" ? undefined : null,
  });
  const style = { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 20 : undefined, opacity: isDragging ? .72 : 1 };
  const dragHandle = (
    <button className="course-drag-handle" type="button" aria-label={`Move ${course.name}`} title={`Drag to reorder ${course.name}`} {...attributes} {...listeners}>
      <SketchIcon name="grid" size={15} />
    </button>
  );
  return <div ref={setNodeRef} style={style} className={`sortable-course-card ${isDragging ? "dragging" : ""}`}><CourseCard course={course} variant="dashboard" dragHandle={dragHandle} /></div>;
}

function UpcomingWidget() {
  const { assignments, courses } = useDemo();
  const active = assignments.filter((item) => !isArchived(item));
  const groups = [
    { id: "today", label: "Today" },
    { id: "week", label: "This week" },
    { id: "later", label: "Later" },
    { id: "overdue", label: "Overdue" },
  ];
  return <div className="widget-body list">{groups.map((group) => {
    const items = active.filter((item) => urgency(item) === group.id).slice(0, 3);
    if (!items.length) return null;
    return <div className="list-section" key={group.id}><p className={`section-label ${group.id === "overdue" ? "overdue" : ""}`}>{group.label}</p>{items.map((item) => {
      const course = courses.find((entry) => entry.id === item.courseId) ?? { name: "Personal" };
      return <div key={item.id} className={`assignment-row compact-assignment-row ${urgency(item) === "overdue" ? "assignment-overdue" : ""}`}><AssignmentDone id={item.id} status={item.status} title={item.title} compact /><Link href={`/assignments/${item.id}`}><span className="assignment-title">{item.title}</span><span className="assignment-meta">{course.name} · {dueLabel(item)}</span><TaskTagLabels assignment={item} /></Link><AssignmentDismiss assignment={item} /></div>;
    })}</div>;
  })}<Link href="/assignments" className="text-link list-footer-link">All assignments <SketchIcon name="arrow-right" size={13} /></Link></div>;
}

function GradesWidget() {
  const { courses } = useDemo();
  return <div className="widget-body">{courses.map((course) => <Link href={`/courses/${course.id}/grades`} className="grade-row" key={course.id}><span><span className="grade-course">{course.name}</span>{course.grade !== null && <span className="progress-track grade-progress"><span className="progress-fill" style={{ width: `${Math.min(100, Math.max(0, course.grade))}%` }} /></span>}</span><span className="grade-value">{gradeLabel(course)} <small>{course.letter}</small><ProjectionLabel courseId={course.id} /></span></Link>)}</div>;
}

function AnnouncementsWidget() {
  return <div className="widget-body"><div className="announcement"><strong>Lab groups posted</strong><p>Ms. Rivera added lab groups and preparation notes for Thursday.</p></div><div className="announcement"><strong>Essay workshop reminder</strong><p>Bring a printed thesis and one body paragraph to class.</p></div></div>;
}

function MiniCalendarWidget() {
  const today = new Date().getDate();
  return <div className="widget-body"><p className="widget-caption">{new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" })}</p><div className="mini-calendar">{Array.from({ length: 35 }, (_, index) => { const day = index - 2; return <span className={`mini-day ${day === today ? "today" : ""}`} key={index}>{day > 0 && day <= 31 ? day : ""}</span>; })}</div></div>;
}

function ProgressWidget() {
  const { assignments } = useDemo();
  const stats = useMemo(() => [
    { label: "Completed", value: assignments.filter((item) => item.status === "done" || item.status === "graded" || item.status === "submitted").length },
    { label: "In progress", value: assignments.filter((item) => item.status === "in-progress" || item.status === "ready").length },
    { label: "Not started", value: assignments.filter((item) => item.status === "not-started").length },
  ], [assignments]);
  return <div className="widget-body"><div className="stats-row">{stats.map((stat) => <div className="stat" key={stat.label}><span className="stat-value" key={stat.value}>{stat.value}</span><span className="stat-label">{stat.label}</span></div>)}</div><div className="widget-footnote">{assignments.length} assignments in this demo</div></div>;
}
