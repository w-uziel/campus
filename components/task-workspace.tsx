"use client";
import Link from 'next/link';
import { GripVertical } from 'lucide-react';
import { createPortal } from 'react-dom';
import { SketchIcon } from './ui/sketch-icon';
import { useEffect, useState } from 'react';
import { DndContext, DragOverlay, useDraggable, useDroppable, MouseSensor, TouchSensor, KeyboardSensor, pointerWithin, rectIntersection, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import type { Assignment } from '@/lib/types';
import { quadrant, suggestUrgent, makeDue, type TaskPatch } from '@/lib/task-planning';
import { compareDue, dueLabel, isArchived, completionLabel, assignmentStatusLabel, dueDate, urgency } from '@/lib/utils';
import { useDemo } from './demo-provider';
import { AssignmentDone } from './ui/assignment-done';
import { TeacherContactActions } from './teacher-contact-actions';
import { TaskEditor } from './task-editor';
const quadrants = [{ id: 'true-true', label: 'Urgent · Important' }, { id: 'false-true', label: 'Not urgent · Important' }, { id: 'true-false', label: 'Urgent · Unimportant' }, { id: 'false-false', label: 'Not urgent · Unimportant' }, { id: 'unclassified', label: 'Unclassified' }];
function DropZone({ id, count, children }: { id: string; count: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled: id === 'unclassified' });
  const descriptions: Record<string, string> = {
    'true-true': 'Do first', 'false-true': 'Make time for it',
    'true-false': 'Keep it brief', 'false-false': 'Save for later',
    unclassified: 'Choose urgency and importance to place a task.',
  };
  return <section ref={setNodeRef} className={`content-card task-quadrant ${id === 'unclassified' ? 'task-inbox' : ''} ${isOver ? 'task-drop-over' : ''}`}>
    <header className="content-card-header task-quadrant-heading"><div><h3 className="widget-title">{quadrants.find(q => q.id === id)?.label}</h3><p>{descriptions[id]}</p></div><span className="task-count" aria-label={`${count} items`}>{count}</span></header>
    <div className="task-quadrant-body">{children}
    {!count && <p className="task-empty-quadrant">{id === 'unclassified' ? 'All tasks have a place.' : isOver ? 'Release to move here' : 'Drag a task here'}</p>}</div>
  </section>;
}
function DraggableTask({ id, enabled, children }: { id: string; enabled: boolean; children: (handle: React.ReactNode) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({ id, disabled: !enabled });
  function isControl(target: EventTarget | null) {
    return target instanceof Element && !!target.closest('input,select,textarea,summary,details,button:not(.task-drag)');
  }
  const handle = enabled ? <button type="button" ref={setActivatorNodeRef} {...attributes} {...listeners} className="task-icon-button task-drag" aria-label="Drag task to a quadrant" title="Drag to move · Space then arrow keys for keyboard"><GripVertical size={16} aria-hidden="true" /></button> : null;
  return <div ref={setNodeRef} className={`task-drag-shell ${enabled ? 'is-draggable' : ''} ${isDragging ? 'is-dragging' : ''}`}
    onMouseDown={event => { if (enabled && !isControl(event.target) && !(event.target instanceof Element && event.target.closest('.task-drag'))) listeners?.onMouseDown?.(event); }}
    onTouchStart={event => { if (enabled && !isControl(event.target) && !(event.target instanceof Element && event.target.closest('.task-drag'))) listeners?.onTouchStart?.(event); }}>
    {children(handle)}
  </div>;
}
export function TaskWorkspace({ courseId, showTeacherContacts = false }: {
    courseId?: string;
    showTeacherContacts?: boolean;
}) {
    const { assignments, courses, planning, patchTasks, saveTags } = useDemo();
    const [draggedId, setDraggedId] = useState<string | null>(null), [selecting, setSelecting] = useState(false), [archive, setArchive] = useState(false), [query, setQuery] = useState(''), [course, setCourse] = useState(courseId ?? 'all'), [tag, setTag] = useState('all'), [priority, setPriority] = useState('all'), [status, setStatus] = useState('all'), [matrix, setMatrix] = useState(false), [selected, setSelected] = useState<string[]>([]), [editor, setEditor] = useState<Assignment | 'new' | null>(null), [manageTags, setManageTags] = useState(false), [tagName, setTagName] = useState(''), [tagColor, setTagColor] = useState('#507862'), [bulkDate, setBulkDate] = useState(''), [confirmDate, setConfirmDate] = useState(false), [message, setMessage] = useState(''), [now, setNow] = useState(() => Date.now());
    useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer); }, []);
    const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }), useSensor(KeyboardSensor));
    const items = assignments.filter(t => isArchived(t) === archive && (course === 'all' || t.courseId === course) && (tag === 'all' || t.tagIds?.includes(tag)) && (priority === 'all' || quadrant(t) === priority) && (status === 'all' || t.status === status) && `${t.title} ${t.notes ?? ''}`.toLowerCase().includes(query.toLowerCase())).sort(compareDue);
    const ids = selected.filter(id => items.some(t => t.id === id));
    function bulk(patch: TaskPatch) { patchTasks(ids, patch); setMessage(`Updated ${ids.length} items.`); setSelected([]); }
    function dragEnd(event: DragEndEvent) { setDraggedId(null); const q = quadrants.find(q => q.id === event.over?.id); if (!q || q.id === 'unclassified')
        return; const [urgent, important] = q.id.split('-').map(x => x === 'true'); patchTasks([String(event.active.id)], { urgent, important }); setMessage(`Moved to ${q.label}.`); }
    function row(task: Assignment) {
      const c = courses.find(c => c.id === task.courseId);
      const suggestion = !archive && suggestUrgent(task, planning.urgencyHours, now);
      return <DraggableTask key={task.id} id={task.id} enabled={matrix && !archive && !selecting}>{handle => <article className={`task-item ${ids.includes(task.id) ? 'task-item-selected' : ''}`} key={task.id}>
        <div className="task-item-main">
          {selecting && <input className="task-select" aria-label={`Select ${task.title}`} type="checkbox" checked={ids.includes(task.id)} onChange={e => setSelected(e.target.checked ? [...selected, task.id] : selected.filter(id => id !== task.id))} />}
          {handle}
          <AssignmentDone id={task.id} title={task.title} status={task.status} compact />
          <Link draggable={false} className="assignment-main-link" href={`/assignments/${task.id}`}><span className="assignment-title">{task.title}</span><span className="assignment-meta">{c?.shortName ?? c?.name ?? 'Personal'}<span aria-hidden="true"> · </span>{archive ? completionLabel(task) : dueLabel(task)}</span></Link>
        </div>
        <div className="task-item-footer">
          <div className="task-item-labels">
            {task.tagIds?.map(id => { const t = planning.tags.find(t => t.id === id); return t && <button className="task-tag" key={id} style={{ borderColor: t.color }} onClick={() => { setTag(id); setArchive(false); setSelected([]); }}><span style={{ background: t.color }} />{t.name}</button>; })}
            {suggestion && <button className="task-suggestion" aria-label={`Apply suggested urgent for ${task.title}`} onClick={() => patchTasks([task.id], { urgent: true })}>{urgency(task) === 'overdue' ? 'Overdue' : 'Due soon'} <span>Apply urgent</span></button>}
          </div>
          <details className="task-options">
            <summary aria-label={`Options for ${task.title}`}><SketchIcon name="sliders" size={14} />Options</summary>
            <div className="task-item-tools">
              <label>Status<select className="select" aria-label={`Status for ${task.title}`} value={task.status} onChange={e => patchTasks([task.id], { status: e.target.value as Assignment['status'], dismissed: false })}>{['not-started', 'in-progress', 'ready', 'done', ...(task.status === 'submitted' ? ['submitted'] : []), ...(task.status === 'graded' ? ['graded'] : [])].map(value => <option key={value} value={value}>{assignmentStatusLabel(value as Assignment['status'])}</option>)}</select></label>
              <label>Urgency<select className="select" aria-label={`Urgency for ${task.title}`} value={task.urgent === undefined ? '' : String(task.urgent)} onChange={e => patchTasks([task.id], { urgent: e.target.value === 'true' })}><option value="" disabled>Not set</option><option value="true">Urgent</option><option value="false">Not urgent</option></select></label>
              <label>Importance<select className="select" aria-label={`Importance for ${task.title}`} value={task.important === undefined ? '' : String(task.important)} onChange={e => patchTasks([task.id], { important: e.target.value === 'true' })}><option value="" disabled>Not set</option><option value="true">Important</option><option value="false">Unimportant</option></select></label>
              <div className="task-option-actions"><button className="button ghost" onClick={() => setEditor(task)}>Edit details</button><button className="button ghost" onClick={() => patchTasks([task.id], { dismissed: !task.dismissed })}>{task.dismissed ? 'Restore task' : 'Dismiss task'}</button></div>
              {showTeacherContacts && c && <details className="task-teachers"><summary>Teacher contacts</summary><TeacherContactActions teachers={c.teachers} subject={task.title} variant="row" /></details>}
            </div>
          </details>
        </div>
        {task.notes && <p className="task-note">{task.notes}</p>}
      </article>}</DraggableTask>;
    }
    return <div className="task-workspace" data-dragging={draggedId !== null}>
    <div className="task-toolbar"><div className="segmented"><button className={!archive ? 'active' : ''} aria-pressed={!archive} onClick={() => { setArchive(false); setSelected([]); }}>Active</button><button className={archive ? 'active' : ''} aria-pressed={archive} onClick={() => { setArchive(true); setSelected([]); }}>Archive</button></div><div className="segmented task-view-switch"><button className={!matrix ? "task-view-button active" : "task-view-button"} aria-pressed={!matrix} onClick={() => setMatrix(false)}><SketchIcon name="clipboard" size={15} />List</button><button className={matrix ? "task-view-button active" : "task-view-button"} aria-pressed={matrix} onClick={() => setMatrix(true)}><SketchIcon name="grid" size={15} />Matrix</button></div><button className="button ghost task-quiet-button" aria-expanded={manageTags} onClick={() => setManageTags(!manageTags)}><SketchIcon name="tag" size={15} />Tags</button><button className="button ghost task-quiet-button" aria-pressed={selecting} onClick={() => {setSelecting(!selecting);setSelected([]);}}><SketchIcon name="check" size={15} />{selecting ? "Done selecting" : "Select"}</button><button className="button primary" onClick={() => setEditor('new')}><SketchIcon name="plus" size={16} />New task</button></div>
    
    {editor && <TaskEditor key={editor === 'new' ? 'new' : editor.id} task={editor === 'new' ? undefined : editor} onClose={() => setEditor(null)}/>}
    {manageTags && <section className="content-card task-editor"><h2>Tags</h2><p>Items can have any number of tags. Deleting a tag keeps its tasks.</p>{planning.tags.map(t => <div className="task-toolbar" key={t.id}><input aria-label={`Name for ${t.name}`} value={t.name} onChange={e => saveTags(planning.tags.map(tag => tag.id === t.id ? { ...tag, name: e.target.value } : tag))}/><input aria-label={`Color for ${t.name}`} type="color" value={t.color} onChange={e => saveTags(planning.tags.map(tag => tag.id === t.id ? { ...tag, color: e.target.value } : tag))}/><button className="button ghost" onClick={() => { saveTags(planning.tags.filter(tag => tag.id !== t.id)); if (tag === t.id)
        setTag('all'); }}>Delete tag</button></div>)}<form className="task-toolbar" onSubmit={e => { e.preventDefault(); if (!tagName.trim() || planning.tags.some(t => t.name.toLowerCase() === tagName.trim().toLowerCase()))
        return; saveTags([...planning.tags, { id: crypto.randomUUID(), name: tagName.trim(), color: tagColor }]); setTagName(''); }}><input aria-label="New tag name" required placeholder="New tag" value={tagName} onChange={e => setTagName(e.target.value)}/><input aria-label="New tag color" type="color" value={tagColor} onChange={e => setTagColor(e.target.value)}/><button className="button">Create tag</button></form></section>}
    <div className="filter-bar task-filters"><input className="input" aria-label="Search assignments" placeholder="Search tasks and tests…" name="task-search" autoComplete="off" value={query} onChange={e => setQuery(e.target.value)}/><select className="select" aria-label="Filter by course" value={course} onChange={e => setCourse(e.target.value)}><option value="all">All courses</option><option value="">Personal / no course</option>{courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select><select className="select" aria-label="Open tag" value={tag} onChange={e => { setTag(e.target.value); setArchive(false); setSelected([]); }}><option value="all">All tags</option>{planning.tags.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select><select className="select" aria-label="Filter by priority" value={priority} onChange={e => setPriority(e.target.value)}><option value="all">All priorities</option>{quadrants.map(q => <option key={q.id} value={q.id}>{q.label}</option>)}</select><select className="select" aria-label="Filter by status" value={status} onChange={e => setStatus(e.target.value)}><option value="all">All statuses</option>{['not-started', 'in-progress', 'ready', 'done', 'submitted', 'graded'].map(s => <option key={s}>{s}</option>)}</select></div>
    <div className="task-results"><span>{items.length} {archive ? "archived" : "active"} {items.length === 1 ? "item" : "items"}</span>{selecting && <label><input type="checkbox" aria-label="Select all visible tasks" checked={items.length > 0 && ids.length === items.length} onChange={e => setSelected(e.target.checked ? items.map(t => t.id) : [])}/> Select all</label>}{tag !== 'all' && <strong>{planning.tags.find(t => t.id === tag)?.name}</strong>}</div>
    {ids.length > 0 && <section className="content-card task-bulk"><strong>{ids.length} selected</strong><div className="task-toolbar"><button className="button" onClick={() => bulk({ status: 'done', dismissed: false })}>Complete</button><button className="button" onClick={() => bulk({ status: 'not-started', dismissed: false })}>Restore</button><button className="button" onClick={() => bulk({ dismissed: true })}>Dismiss</button><select className="select" aria-label="Bulk urgency" value="" onChange={e => bulk({ urgent: e.target.value === 'true' })}><option value="" disabled>Set urgency</option><option value="true">Urgent</option><option value="false">Not urgent</option></select><select className="select" aria-label="Bulk importance" value="" onChange={e => bulk({ important: e.target.value === 'true' })}><option value="" disabled>Set importance</option><option value="true">Important</option><option value="false">Unimportant</option></select><select className="select" aria-label="Bulk course" value="_" onChange={e => bulk({ courseId: e.target.value })}><option value="_" disabled>Change course</option><option value="">No course</option>{courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div><div className="task-toolbar"><select className="select" aria-label="Bulk tags" value="" onChange={e => { const [mode, id] = e.target.value.split(':'); for (const task of items.filter(t => ids.includes(t.id)))
        patchTasks([task.id], { tagIds: mode === 'add' ? [...new Set([...(task.tagIds ?? []), id])] : (task.tagIds ?? []).filter(t => t !== id) }); setMessage(`Updated tags on ${ids.length} items.`); setSelected([]); }}><option value="" disabled>Add or remove tag</option>{planning.tags.flatMap(t => [<option key={`add${t.id}`} value={`add:${t.id}`}>Add {t.name}</option>, <option key={`remove${t.id}`} value={`remove:${t.id}`}>Remove {t.name}</option>])}</select><input aria-label="Shared due date" type="date" onInput={e => { setBulkDate(e.currentTarget.value); setConfirmDate(false); }} value={bulkDate} onChange={e => { setBulkDate(e.target.value); setConfirmDate(false); }}/><button className="button" disabled={!bulkDate} onClick={() => setConfirmDate(true)}>Preview date change</button>{confirmDate && <><span>Set {ids.length} items to {bulkDate}, without a time?</span><button className="button primary" onClick={() => { bulk({ due: makeDue(bulkDate) }); setConfirmDate(false); }}>Apply date</button></>}</div></section>}
    <span role="status" className="task-feedback">{message}</span>
    {matrix ? <DndContext sensors={sensors} collisionDetection={args => { const hits = pointerWithin(args); return hits.length ? hits : rectIntersection(args); }} onDragStart={event => setDraggedId(String(event.active.id))} onDragCancel={() => setDraggedId(null)} onDragEnd={dragEnd}><div className="task-board"><div className="task-matrix">{quadrants.filter(q => q.id !== 'unclassified').map(q => <DropZone key={q.id} id={q.id} count={items.filter(t => quadrant(t) === q.id).length}>{items.filter(t => quadrant(t) === q.id).map(row)}</DropZone>)}</div><DropZone id="unclassified" count={items.filter(t => quadrant(t) === 'unclassified').length}>{items.filter(t => quadrant(t) === 'unclassified').map(row)}</DropZone></div>{typeof document !== 'undefined' && createPortal(<DragOverlay zIndex={2000} dropAnimation={null}>{draggedId && <div className="task-drag-preview"><GripVertical size={16} aria-hidden="true" /><div><strong>{assignments.find(task => task.id === draggedId)?.title}</strong><span>Move to a quadrant</span></div></div>}</DragOverlay>, document.body)}</DndContext> : <section className="content-card task-list">{archive ? items.map(row) : [
      { id: 'today', label: 'Today' }, { id: 'week', label: 'This week' },
      { id: 'later', label: 'Later' }, { id: 'overdue', label: 'Overdue' }, { id: 'no-date', label: 'No due date' },
    ].map(group => {
      const grouped = items.filter(task => (Number.isFinite(dueDate(task).getTime()) ? urgency(task) : 'no-date') === group.id);
      return grouped.length ? <div className="list-section" key={group.id}><p className="section-label">{group.label}</p>{grouped.map(row)}</div> : null;
    })}{!items.length && <p className="empty">No matching items. Add a task or adjust your filters.</p>}</section>}
  </div>;
}
