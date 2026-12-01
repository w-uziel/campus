"use client";
import Link from "next/link";
import { useDemo } from "./demo-provider";
import { dueLabel } from "@/lib/utils";
import type { Assignment } from "@/lib/types";
import { CourseUpcoming } from "./course-upcoming";
import { MaterialTree } from "./material-tree";
import { SketchIcon } from "./ui/sketch-icon";

export function CourseOverview({courseId}:{courseId:string}) {
  const {events,materials}=useDemo();const courseEvents=events.filter(e=>e.courseId===courseId);
  return <><div className="content-grid course-overview-grid"><section className="content-card course-materials-card"><div className="content-card-header"><h2>Materials</h2><Link href={`/courses/${courseId}/materials`} className="text-link">View all <SketchIcon name="arrow-right" size={13}/></Link></div><MaterialTree courseId={courseId} items={materials[courseId]??[]}/></section><aside className="stack"><section className="content-card"><div className="content-card-header"><h2>Upcoming work</h2></div><div className="content-card-body"><CourseUpcoming courseId={courseId}/></div></section><section className="content-card"><div className="content-card-header"><h2>Events</h2></div><div className="content-card-body">{courseEvents.length?courseEvents.map(event=><div className="assignment-row event-row" key={event.id}><SketchIcon name="calendar" size={16}/><span><span className="assignment-title">{event.title}</span><span className="assignment-meta">{dueLabel({due:event.due,dueOffset:event.offset,dueTime:event.time} as Assignment)}</span></span></div>):<p className="muted-copy">No upcoming course events.</p>}</div></section></aside></div></>;
}
export function CourseMaterials({courseId}:{courseId:string}) {
  const {materials}=useDemo();return <section className="content-card"><div className="content-card-header"><h2>Materials</h2></div><MaterialTree courseId={courseId} items={materials[courseId]??[]}/></section>;
}
