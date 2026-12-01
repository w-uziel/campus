import type { Assignment, Course, Due } from './types';
import { dueDate } from './utils';
export type TaskTag = {
    id: string;
    name: string;
    color: string;
};
export type TaskPatch = Partial<Pick<Assignment, 'title' | 'courseId' | 'due' | 'status' | 'dismissed'>> & {
    notes?: string;
    tagIds?: string[];
    urgent?: boolean;
    important?: boolean;
};
export type TaskPlanning = {
    personal: Assignment[];
    patches: Record<string, TaskPatch>;
    tags: TaskTag[];
    urgencyHours: number;
};
export const emptyPlanning: TaskPlanning = { personal: [], patches: {}, tags: [], urgencyHours: 36 };
export const planningKey = 'schoolview-task-planning-v1';
export function makeDue(date = '', time = ''): Due {
    const iso = date && time ? new Date(`${date}T${time}:00`).toISOString() : null;
    return { text: date ? `${date}${time ? ` ${time}` : ''}` : 'No due date', date: date || null, iso, epochSeconds: iso ? new Date(iso).getTime() / 1000 : null, precision: time ? 'minute' : date ? 'date' : 'unknown', timeDisplayed: !!time, timezone: time ? Intl.DateTimeFormat().resolvedOptions().timeZone : null, warnings: [] };
}
export function suggestUrgent(task: Assignment, hours: number, now = Date.now()) {
    if (task.urgent !== undefined)
        return false;
    const due = task.due;
    if (due && (!due.timeDisplayed || !due.iso || due.warnings.length))
        return false;
    if (!due && (task.dueOffset === undefined || !task.dueTime))
        return false;
    const timestamp = due ? new Date(due.iso!).getTime() : dueDate(task).getTime();
    return Number.isFinite(timestamp) && timestamp <= now + hours * 3600000;
}
export function quadrant(task: Assignment) { return task.urgent === undefined || task.important === undefined ? 'unclassified' : `${task.urgent}-${task.important}`; }
export function readPlanning(raw: string | null): TaskPlanning {
    try {
        const value = JSON.parse(raw || 'null');
        if (!value || typeof value !== 'object')
            return { ...emptyPlanning };
        const tags: TaskTag[] = Array.isArray(value.tags) ? value.tags.filter((t: TaskTag) => t && typeof t.id === 'string' && typeof t.name === 'string' && /^#[a-f0-9]{6}$/i.test(t.color)) : [];
        const patches: Record<string, TaskPatch> = {};
        for (const [id, patch] of Object.entries(value.patches || {})) {
            if (!patch || typeof patch !== 'object')
                continue;
            const p = patch as TaskPatch, clean: TaskPatch = {};
            for (const key of ['title', 'courseId', 'notes'] as const)
                if (typeof p[key] === 'string')
                    clean[key] = p[key];
            for (const key of ['urgent', 'important', 'dismissed'] as const)
                if (typeof p[key] === 'boolean')
                    clean[key] = p[key];
            if (['not-started', 'in-progress', 'ready', 'done', 'submitted', 'graded'].includes(p.status || ''))
                clean.status = p.status;
            if (Array.isArray(p.tagIds))
                clean.tagIds = p.tagIds.filter(id => tags.some(t => t.id === id));
            if (p.due && typeof p.due === 'object' && Array.isArray(p.due.warnings) && (p.due.date === null || /^\d{4}-\d{2}-\d{2}$/.test(p.due.date || '')) && (p.due.iso === null || Number.isFinite(Date.parse(p.due.iso))))
                clean.due = {
                    text: typeof p.due.text === 'string' ? p.due.text : p.due.date || 'No due date',
                    date: p.due.date, iso: p.due.iso,
                    epochSeconds: p.due.iso ? Date.parse(p.due.iso) / 1000 : null,
                    precision: p.due.timeDisplayed === true && p.due.iso ? 'minute' : p.due.date ? 'date' : 'unknown',
                    timeDisplayed: p.due.timeDisplayed === true,
                    timezone: typeof p.due.timezone === 'string' ? p.due.timezone : null,
                    warnings: p.due.warnings.filter(w => typeof w === 'string'),
                };
            patches[id] = clean;
        }
        const personal: Assignment[] = Array.isArray(value.personal) ? value.personal.filter((t: Assignment) => t && typeof t.id === 'string' && t.id.startsWith('personal_') && typeof t.title === 'string' && typeof t.description === 'string' && typeof t.courseId === 'string' && t.personal === true).map((t: Assignment) => ({ id: t.id, title: t.title, description: t.description, courseId: t.courseId, personal: true, type: t.type === 'quiz' ? 'quiz' : 'assignment', points: null, status: 'not-started', due: makeDue() })) : [];
        return { personal, patches, tags, urgencyHours: Number.isFinite(value.urgencyHours) && value.urgencyHours > 0 && value.urgencyHours <= 8760 ? value.urgencyHours : 36 };
    }
    catch {
        return { ...emptyPlanning };
    }
}
export function quickAdd(text: string, courses: Course[], tags: TaskTag[], now = new Date()) {
    let title = text.trim(), date = '', time = '', courseId = '';
    const tagIds: string[] = [];
    for (const tag of tags) {
        const token = `#${tag.name.includes(' ') ? `"${tag.name}"` : tag.name}`;
        const pattern = new RegExp(`(^|\\s)${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$)`, 'i');
        if (pattern.test(title)) {
            tagIds.push(tag.id);
            title = title.replace(pattern, ' ').trim();
        }
    }
    for (const course of [...courses].sort((a, b) => b.name.length - a.name.length)) {
        const token = `@${course.name}`;
        const pattern = new RegExp(`(^|\\s)${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$)`, 'i');
        if (pattern.test(title)) {
            courseId = course.id;
            title = title.replace(pattern, ' ').trim();
            break;
        }
    }
    const dateMatch = title.match(/\b(\d{4}-\d{2}-\d{2}|today|tomorrow)\b/i);
    if (dateMatch) {
        const token = dateMatch[0].toLowerCase(), day = new Date(now);
        if (token === 'tomorrow')
            day.setDate(day.getDate() + 1);
        const candidate = /^\d/.test(token) ? token : `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
        const parsed = new Date(`${candidate}T12:00:00`);
        if (Number.isFinite(parsed.getTime()) && parsed.getFullYear() === Number(candidate.slice(0, 4)) && parsed.getMonth() + 1 === Number(candidate.slice(5, 7)) && parsed.getDate() === Number(candidate.slice(8, 10))) {
            date = candidate;
            title = title.replace(dateMatch[0], '').trim();
        }
    }
    const clock = title.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (date && clock) {
        time = `${clock[1].padStart(2, '0')}:${clock[2]}`;
        title = title.replace(clock[0], '').trim();
    }
    return { title: title.replace(/\s+/g, ' '), courseId, tagIds, date, time };
}
