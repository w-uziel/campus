"use client";
import type { Assignment } from '@/lib/types';
import { useDemo } from './demo-provider';

export function TaskTagLabels({ assignment }: { assignment: Assignment }) {
  const { planning } = useDemo();
  const tags = planning.tags.filter(tag => assignment.tagIds?.includes(tag.id));
  if (!tags.length) return null;
  return <span className="task-inline-tags">{tags.map(tag => <span key={tag.id} className="task-tag" style={{ borderColor: tag.color }}><span style={{ background: tag.color }} />{tag.name}</span>)}</span>;
}
