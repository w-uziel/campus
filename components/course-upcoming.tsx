"use client";

import Link from "next/link";
import { dueLabel, isArchived, urgency, compareUpcoming } from "@/lib/utils";
import { useDemo } from "./demo-provider";
import { AssignmentDismiss } from "./ui/assignment-dismiss";
import { AssignmentDone } from "./ui/assignment-done";

export function CourseUpcoming({ courseId }: { courseId: string }) {
  const { assignments } = useDemo();
  const items = assignments.filter((item) => item.courseId === courseId && !isArchived(item)).sort(compareUpcoming).slice(0, 5);
  return <div>{items.map((item) => <div key={item.id} className={`assignment-row compact-assignment-row ${urgency(item) === "overdue" ? "assignment-overdue" : ""}`}><AssignmentDone id={item.id} status={item.status} title={item.title} compact /><Link href={`/assignments/${item.id}`}><span className="assignment-title">{item.title}</span><span className="assignment-meta">{dueLabel(item)}</span></Link><AssignmentDismiss assignment={item} /></div>)}</div>;
}
