"use client";

import { useEffect, useRef, useState } from "react";
import { buildGmailComposeUrl, buildGmailHistoryUrl, normalizeSchoolEmail } from "@/lib/gmail";
import type { TeacherContact } from "@/lib/types";
import { SketchIcon } from "./ui/sketch-icon";

type Feedback = {
  teacherIndex: number;
  message: string;
};

type TeacherContactActionsProps = {
  teachers: TeacherContact[];
  subject: string;
  variant?: "card" | "header" | "row" | "detail";
};

export function TeacherContactActions({ teachers, subject, variant = "detail" }: TeacherContactActionsProps) {
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
  }, []);

  async function copyEmail(email: string, teacherIndex: number) {
    try {
      if (!navigator.clipboard) throw new Error("Clipboard API unavailable");
      await navigator.clipboard.writeText(email);
      showFeedback({ teacherIndex, message: "Email copied" });
    } catch {
      showFeedback({ teacherIndex, message: "Copy unavailable" });
    }
  }

  function showFeedback(nextFeedback: Feedback) {
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    setFeedback(nextFeedback);
    feedbackTimer.current = setTimeout(() => setFeedback(null), 1800);
  }

  if (!teachers.length) {
    return (
      <section className={`teacher-contacts teacher-contacts-${variant}`} aria-label="Teacher contact">
        <p className="teacher-contacts-label">Teacher</p>
        <p className="teacher-unavailable">Teacher information unavailable</p>
      </section>
    );
  }

  return (
    <section className={`teacher-contacts teacher-contacts-${variant}`} aria-label={teachers.length === 1 ? "Teacher contact" : "Teacher contacts"}>
      <p className="teacher-contacts-label">{teachers.length === 1 ? "Teacher" : "Teachers"}</p>
      <div className="teacher-contact-list">
        {teachers.map((teacher, teacherIndex) => {
          const email = normalizeSchoolEmail(teacher.email);
          const composeUrl = email ? buildGmailComposeUrl(email, subject) : null;
          const historyUrl = email ? buildGmailHistoryUrl(email) : null;
          const feedbackMessage = feedback?.teacherIndex === teacherIndex ? feedback.message : null;

          return (
            <div className="teacher-contact" key={`${teacher.name}-${teacher.email ?? teacherIndex}`}>
              <div className="teacher-identity">
                <strong className="teacher-name">{teacher.name}</strong>
                {email ? (
                  <button
                    type="button"
                    className="teacher-email"
                    onClick={() => copyEmail(email, teacherIndex)}
                    aria-label={`Copy ${teacher.name}'s email address, ${email}`}
                  >
                    <SketchIcon name="clipboard" size={13} />
                    <span>{email}</span>
                  </button>
                ) : (
                  <span className="teacher-unavailable">School email unavailable</span>
                )}
                <span className={`teacher-copy-feedback ${feedbackMessage ? "visible" : ""}`} aria-live="polite">
                  {feedbackMessage ?? "\u00a0"}
                </span>
              </div>
              <div className="teacher-actions">
                {composeUrl ? (
                  <a className="button primary teacher-action" href={composeUrl} target="_blank" rel="noopener noreferrer">
                    <SketchIcon name="send" size={13} /> Send email
                  </a>
                ) : (
                  <button className="button primary teacher-action" type="button" disabled>
                    <SketchIcon name="send" size={13} /> Send email
                  </button>
                )}
                {historyUrl ? (
                  <a className="button ghost teacher-action" href={historyUrl} target="_blank" rel="noopener noreferrer">
                    <SketchIcon name="search" size={13} /> Email history
                  </a>
                ) : (
                  <button className="button ghost teacher-action" type="button" disabled>
                    <SketchIcon name="search" size={13} /> Email history
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
