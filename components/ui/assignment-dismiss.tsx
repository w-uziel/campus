"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Assignment } from "@/lib/types";
import { urgency } from "@/lib/utils";
import { useDemo } from "../demo-provider";
import { useTheme } from "../theme-provider";

const scratches = [
  "M12 19 L982 32 L31 43 L969 12 L16 63 L988 48 L36 78 L975 66 L21 92",
  "M975 87 L23 27 L983 57 L41 10 L961 96 L18 49 L978 22 L29 87",
  "M47 95 L943 8 M11 9 L983 94 M8 71 L994 36 M72 16 L954 79",
];

export function AssignmentDismiss({ assignment }: { assignment: Assignment }) {
  const { setAssignmentDismissed } = useDemo();
  const { coolness, visualStyle } = useTheme();
  const effects = visualStyle === "professional" ? "dead" : coolness;
  const [target, setTarget] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!target) return;
    const wasInert = target.inert;
    target.setAttribute("inert", "");
    // Alive draws first; Muted only fades; Dead finishes an in-flight dismissal immediately.
    const exit = effects === "dead" ? null : target.animate(effects === "muted" ? [
      { opacity: 1 },
      { opacity: 0 },
    ] : [
      { opacity: 1, transform: "translateX(0) rotate(0)" },
      { opacity: 0, transform: "translateX(18px) rotate(-1.5deg) scale(.97)" },
    ], { delay: effects === "alive" ? 850 : 0, duration: effects === "alive" ? 280 : 140, easing: "ease-in", fill: "forwards" });
    let cancelled = false;
    (exit?.finished ?? Promise.resolve()).then(() => {
      if (cancelled) return;
      setAssignmentDismissed(assignment.id, true);
      setTarget(null);
    }).catch(() => { /* Unmounting cancels the animation. */ });
    return () => {
      cancelled = true;
      exit?.cancel();
      if (!wasInert) target.removeAttribute("inert");
    };
  }, [target, assignment.id, setAssignmentDismissed, effects]);

  if (urgency(assignment) !== "overdue") return null;
  return <>
    <button
      type="button"
      className="assignment-dismiss"
      disabled={Boolean(target)}
      aria-busy={Boolean(target)}
      onClick={(event) => {
        const row = event.currentTarget.closest<HTMLElement>(".assignment-row, .calendar-event, .assignment-page-heading");
        if (!row || effects === "dead") {
          setAssignmentDismissed(assignment.id, true);
          return;
        }
        setTarget(row);
      }}
    >I am not going to do this</button>
    {target && effects === "alive" && createPortal(
      <span className="assignment-scratch-out" aria-hidden="true">
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none">
          {scratches.map((path, index) => <path key={path} d={path} pathLength="1" className={`scratch-pass-${index}`} />)}
        </svg>
      </span>, target,
    )}
  </>;
}
