"use client";

import Link from "next/link";
import { MaterialExportSettings } from "@/components/material-export-settings";
import { useDemo } from "@/components/demo-provider";
import { useTheme } from "@/components/theme-provider";
import { SketchIcon } from "@/components/ui/sketch-icon";
import { VISUAL_STYLE_LABELS } from "@/lib/theme";
import type { CoolnessLevel, ThemePreference, VisualStyle } from "@/lib/theme";

const appearanceOptions: { value: ThemePreference; label: string; icon: "monitor" | "sun" | "moon" }[] = [
  { value: "system", label: "System", icon: "monitor" },
  { value: "light", label: "Light", icon: "sun" },
  { value: "dark", label: "Dark", icon: "moon" },
];

const styleOptions: { value: VisualStyle; label: string; icon: "book" | "grid" }[] = [
  { value: "sketch", label: "Sketch", icon: "book" },
  { value: "professional", label: "Professional", icon: "grid" },
];

const coolnessOptions: { value: CoolnessLevel; label: string; description: string }[] = [
  { value: "alive", label: "Alive", description: "All the personality, with your style’s usual effects." },
  { value: "muted", label: "Muted", description: "Subtle fades and color changes, without movement or doodles." },
  { value: "dead", label: "Dead", description: "No animations, transitions, or doodles. Everything happens instantly." },
];

export default function SettingsPage() {
  const { resetDemo, courses, setCourseCardColor, planning, setUrgencyHours } = useDemo();
  const { hydrated, preference, resolvedTheme, visualStyle, coolness, setPreference, setVisualStyle, setCoolness } = useTheme();
  const displayedPreference = hydrated ? preference : null;
  const displayedStyle = hydrated ? visualStyle : null;
  const displayedCoolness = hydrated ? coolness : null;
  return <main className="page-shell settings-page">
    <div className="page-heading"><div><p className="eyebrow">School View</p><h1>Settings</h1><p className="page-subtitle">Manage this local prototype.</p></div></div>
    <div className="settings-stack">
      <section className="content-card task-editor"><h2>Task planning</h2><label>Suggest urgent within (hours)<input type="number" min="1" max="8760" value={planning.urgencyHours} onChange={event => setUrgencyHours(Number(event.target.value))} /></label><p>Overdue timed deadlines also qualify. Date-only deadlines are ignored. Suggestions require your explicit acceptance.</p></section>
      <section className="settings-section" aria-labelledby="general-settings-title">
        <h2 id="general-settings-title" className="settings-section-title">General</h2>
        <div className="settings-section-stack">
          <section className="content-card settings-card">
            <div className="settings-icon"><SketchIcon name="settings" size={21} /></div>
            <div><h3>Demo data</h3><p>Restore assignment states, notifications, and course order to their original values.</p></div>
            <button className="button danger" onClick={resetDemo}><SketchIcon name="reset" size={15} /> Reset demo</button>
          </section>
          <MaterialExportSettings />
          <section className="content-card settings-card">
            <div className="settings-icon"><SketchIcon name="megaphone" size={21} /></div>
            <div><h3>Feedback</h3><p>Suggest a bug fix, an edit, a UI improvement, or a new feature.</p></div>
            <Link href="/feedback?from=%2Fsettings" className="button">Give feedback <SketchIcon name="arrow-right" size={15} /></Link>
          </section>
        </div>
      </section>
      <section className="settings-section" aria-labelledby="appearance-settings-title">
        <h2 id="appearance-settings-title" className="settings-section-title">Appearance</h2>
        <div className="settings-section-stack">
          <section className="content-card settings-card style-card">
            <div className="settings-icon"><SketchIcon name="sliders" size={21} /></div>
            <div><h3>Visual style</h3><p>{hydrated ? `${VISUAL_STYLE_LABELS[visualStyle]} is active across School View.` : "Choose how School View presents your work."}</p></div>
            <div className="segmented style-options" role="group" aria-label="Visual style">
              {styleOptions.map((option) => <button key={option.value} type="button" disabled={!hydrated} className={displayedStyle === option.value ? "active" : ""} aria-pressed={displayedStyle === option.value} onClick={() => setVisualStyle(option.value)}><SketchIcon name={option.icon} size={14} />{option.label}</button>)}
            </div>
          </section>
          <section className="content-card course-colors-settings" aria-labelledby="course-colors-title">
            <h3 id="course-colors-title">Course card borders</h3>
            <p>Neutral by default. Choose a color for any course.</p>
            <div className="course-color-options">
              {courses.map(course => <div className="course-color-option" key={course.id}>
                <label><span>{course.name}</span><input type="color" aria-label={`Card border color for ${course.name}`} value={course.cardColor ?? "#8b8b80"} onInput={event => setCourseCardColor(course.id, event.currentTarget.value)} /></label>
                <button type="button" className="button ghost" disabled={!course.cardColor} onClick={() => setCourseCardColor(course.id, null)}>Use neutral</button>
              </div>)}
            </div>
          </section>
          <section className="content-card settings-card appearance-card">
            <div className="settings-icon"><SketchIcon name="sun" size={21} /></div>
            <div><h3>Color mode</h3><p>{hydrated ? `School View is currently using ${resolvedTheme} mode.` : "Match School View to your space."}</p></div>
            <div className="segmented appearance-options" role="group" aria-label="Color mode">
              {appearanceOptions.map((option) => <button key={option.value} type="button" disabled={!hydrated} className={displayedPreference === option.value ? "active" : ""} aria-pressed={displayedPreference === option.value} onClick={() => setPreference(option.value)}><SketchIcon name={option.icon} size={14} />{option.label}</button>)}
            </div>
          </section>
          <section className="content-card settings-card coolness-card">
            <div className="settings-icon"><SketchIcon name="sliders" size={21} /></div>
            <div><h3>Reduce coolness</h3><p id="coolness-description">{hydrated ? coolnessOptions.find((option) => option.value === coolness)?.description : "Choose how much personality School View brings."}</p></div>
            <div className="segmented coolness-options" role="group" aria-label="Reduce coolness" aria-describedby="coolness-description">
              {coolnessOptions.map((option) => <button key={option.value} type="button" disabled={!hydrated} className={displayedCoolness === option.value ? "active" : ""} aria-pressed={displayedCoolness === option.value} onClick={() => setCoolness(option.value)}>{option.label}</button>)}
            </div>
          </section>
        </div>
      </section>
    </div>
  </main>;
}
