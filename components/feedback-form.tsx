"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { SketchIcon } from "@/components/ui/sketch-icon";
import { EMPTY_FEEDBACK, FEEDBACK_DRAFT_KEY, feedbackCategories, readFeedbackDraft, type FeedbackDraft } from "@/lib/feedback";

export function FeedbackForm() {
  const [draft, setDraft] = useState<FeedbackDraft>(EMPTY_FEEDBACK);
  const [hydrated, setHydrated] = useState(false);
  const [saved, setSaved] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const [error, setError] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);
  const detailsRef = useRef<HTMLTextAreaElement>(null);
  const category = feedbackCategories.find((item) => item.value === draft.category)!;

  useEffect(() => {
    const task = window.setTimeout(() => {
      let restored = { ...EMPTY_FEEDBACK };
      let hasDraft = false;
      try {
        const stored = localStorage.getItem(FEEDBACK_DRAFT_KEY);
        if (stored) {
          restored = readFeedbackDraft(JSON.parse(stored));
          hasDraft = true;
        }
        setSaved(hasDraft);
      } catch { /* The form remains usable when browser storage is unavailable. */ }
      const source = new URLSearchParams(window.location.search).get("from");
      if (!hasDraft && source?.startsWith("/") && !source.startsWith("//")) restored.page = source.slice(0, 160);
      setDraft(restored);
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(task);
  }, []);

  function updateDraft(change: Partial<FeedbackDraft>) {
    const next = { ...draft, ...change };
    setDraft(next);
    setSubmitted(false);
    setError("");
    try {
      localStorage.setItem(FEEDBACK_DRAFT_KEY, JSON.stringify(next));
      setSaved(true);
    } catch { setSaved(false); }
  }

  async function sendFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendingRef.current) return;
    for (const field of [titleRef.current, detailsRef.current]) {
      if (field && !field.value.trim()) {
        field.setCustomValidity("Please add more than spaces.");
        field.reportValidity();
        return;
      }
    }
    sendingRef.current = true;
    setSending(true);
    setError("");
    setSubmitted(false);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        setError(typeof result.error === "string" ? result.error : "Couldn’t send your feedback. Your draft is kept here; please try again later.");
        return;
      }
      setSubmitted(true);
      setDraft({ ...EMPTY_FEEDBACK });
      setSaved(false);
      try { localStorage.removeItem(FEEDBACK_DRAFT_KEY); } catch {}
    } catch {
      setError("We couldn’t confirm delivery. Keep your draft and check back later before sending again.");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  function startOver() {
    setDraft({ ...EMPTY_FEEDBACK });
    setSaved(false);
    setSubmitted(false);
    setError("");
    titleRef.current?.setCustomValidity("");
    detailsRef.current?.setCustomValidity("");
    try { localStorage.removeItem(FEEDBACK_DRAFT_KEY); } catch {}
    titleRef.current?.focus();
  }

  return <form className="content-card feedback-form" onSubmit={sendFeedback} aria-busy={sending}>
      {submitted && <div className="feedback-handoff" role="status"><strong>Thanks — your feedback was sent.</strong><p>Your suggestion is in the School View feedback inbox.</p></div>}
      <fieldset disabled={!hydrated || sending} className="feedback-fields">
        <fieldset className="feedback-categories">
          <legend>What kind of feedback?</legend>
          <div className="feedback-category-options">
            {feedbackCategories.map((item) => <label key={item.value} className={`feedback-category ${draft.category === item.value ? "selected" : ""}`}>
              <input type="radio" name="category" value={item.value} checked={draft.category === item.value} onChange={() => updateDraft({ category: item.value })} />
              <span><strong>{item.label}</strong><small>{item.description}</small></span>
            </label>)}
          </div>
        </fieldset>
        <div className="feedback-field">
          <label htmlFor="feedback-title">The short version</label>
          <input ref={titleRef} id="feedback-title" className="input" required maxLength={100} value={draft.title} placeholder="Give your suggestion a title" onChange={(event) => { event.currentTarget.setCustomValidity(""); updateDraft({ title: event.target.value }); }} />
        </div>
        <div className="feedback-field">
          <label htmlFor="feedback-details">Tell us more</label>
          <p id="feedback-details-help">{category.prompt}</p>
          <textarea ref={detailsRef} id="feedback-details" className="input" required maxLength={1500} aria-describedby="feedback-details-help feedback-details-count" value={draft.details} onChange={(event) => { event.currentTarget.setCustomValidity(""); updateDraft({ details: event.target.value }); }} />
          <span id="feedback-details-count" className="feedback-count">{draft.details.length} / 1,500</span>
        </div>
        <div className="feedback-field">
          <label htmlFor="feedback-page">Where in School View? <span>Optional</span></label>
          <input id="feedback-page" className="input" maxLength={160} value={draft.page} placeholder="e.g. /calendar or the Grades page" onChange={(event) => updateDraft({ page: event.target.value })} />
        </div>
        {error && <p role="alert" className="feedback-error">{error}</p>}
        <div className="feedback-actions">
          <button type="submit" className="button primary">{sending ? "Sending…" : "Send feedback"} <SketchIcon name="send" size={15} /></button>
          <button type="button" className="button ghost" onClick={startOver}>Start over</button>
        </div>
      </fieldset>
      <p className="feedback-draft-status" role="status">{saved ? "Draft saved in this browser." : "Send your suggestion directly from School View."}</p>
  </form>;
}
