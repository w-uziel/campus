"use client";
import { useState } from 'react';
import type { Assignment } from '@/lib/types';
import { makeDue, quickAdd, type TaskPatch } from '@/lib/task-planning';
import { dueLabel, dueDate } from '@/lib/utils';
import { useDemo } from './demo-provider';
export function TaskEditor({ task, onClose }: {
    task?: Assignment;
    onClose: () => void;
}) {
    const { courses, planning, patchTasks, addPersonalTask, resetTaskOverrides, originalAssignments } = useDemo();
    const [quick, setQuick] = useState('');
    const [title, setTitle] = useState(task?.title ?? '');
    const [notes, setNotes] = useState(task?.notes ?? '');
    const [courseId, setCourse] = useState(task?.courseId ?? '');
    const [dueTouched, setDueTouched] = useState(false);
    const initialDue = task ? dueDate(task) : null;
    const [date, setDate] = useState(task?.due?.date ?? (initialDue && Number.isFinite(initialDue.getTime()) ? `${initialDue.getFullYear()}-${String(initialDue.getMonth() + 1).padStart(2, '0')}-${String(initialDue.getDate()).padStart(2, '0')}` : ''));
    const [time, setTime] = useState(task?.due?.timeDisplayed && task.due.iso ? new Date(task.due.iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : task?.dueOffset !== undefined && task.dueTime ? dueDate(task).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
    const [type, setType] = useState<'assignment' | 'quiz'>(task?.type === 'quiz' ? 'quiz' : 'assignment');
    const [tags, setTags] = useState(task?.tagIds ?? []);
    const original = originalAssignments.find(t => t.id === task?.id);
    function preview() { const parsed = quickAdd(quick, courses, planning.tags); setTitle(parsed.title); setDate(parsed.date); setDueTouched(true); setTime(parsed.time); setCourse(parsed.courseId); setTags(parsed.tagIds); }
    return <form className="content-card task-editor" onSubmit={e => { e.preventDefault(); if (!title.trim())
        return; const patch: TaskPatch = { title: title.trim(), notes, courseId, ...(dueTouched || !task ? { due: makeDue(date, time) } : {}), tagIds: tags }; if (task)
        patchTasks([task.id], patch);
    else
        addPersonalTask({ id: `personal_${crypto.randomUUID()}`, title: title.trim(), description: '', courseId, personal: true, type, points: null, status: 'not-started', due: makeDue() }, patch); onClose(); }}>
    <h2>{task ? 'Personal edits' : 'New task'}</h2>
    {!task && <div className="task-quick"><label>Quick-add<input value={quick} onChange={e => setQuick(e.target.value)} placeholder='Read chapter tomorrow 16:00 @Course name #tag'/></label><button type="button" className="button" onClick={preview} disabled={!quick.trim()}>Preview</button><p className="muted-copy">Recognizes today, tomorrow, YYYY-MM-DD, 24-hour times, @full course names and existing #tags. Use #&quot;two words&quot; for spaced tags. Review below before saving.</p></div>}
    <div className="task-form-grid"><label>Title<input required value={title} onChange={e => setTitle(e.target.value)}/></label><label>Course<select value={courseId} onChange={e => setCourse(e.target.value)}><option value="">Personal / no course</option>{courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Due date<input type="date" onInput={e => { setDate(e.currentTarget.value); setDueTouched(true); if (!e.currentTarget.value)
        setTime(''); }} value={date} onChange={e => { setDate(e.target.value); setDueTouched(true); if (!e.target.value)
        setTime(''); }}/></label><label>Due time (optional)<input type="time" onInput={e => { setTime(e.currentTarget.value); setDueTouched(true); }} disabled={!date} value={time} onChange={e => { setTime(e.target.value); setDueTouched(true); }}/></label>{!task && <label>Type<select value={type} onChange={e => setType(e.target.value as 'assignment' | 'quiz')}><option value="assignment">Task</option><option value="quiz">Test</option></select></label>}</div>
    <label>Personal notes<textarea value={notes} onChange={e => setNotes(e.target.value)}/></label>
    <fieldset><legend>Tags</legend><div className="task-tag-row">{planning.tags.map(tag => <label key={tag.id}><input type="checkbox" checked={tags.includes(tag.id)} onChange={e => setTags(e.target.checked ? [...tags, tag.id] : tags.filter(id => id !== tag.id))}/>{tag.name}</label>)}{!planning.tags.length && <span>Create tags from the assignments toolbar.</span>}</div></fieldset>
    {original && <details><summary>Original assignment</summary><p>{original.title} · {courses.find(c => c.id === original.courseId)?.name} · {dueLabel(original)}</p><button className="button ghost" type="button" onClick={() => { resetTaskOverrides(original.id); onClose(); }}>Reset title, course and date</button></details>}
    <div className="actions"><button className="button primary" type="submit">{task ? 'Save personal edits' : 'Save task'}</button><button className="button ghost" type="button" onClick={onClose}>Cancel</button></div>
  </form>;
}
