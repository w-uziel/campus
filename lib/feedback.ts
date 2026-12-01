export const FEEDBACK_DRAFT_KEY = "campus-feedback-draft-v1";

export const feedbackCategories = [
  { value: "bug", label: "Bug fix", description: "Something isn’t working.", prompt: "What happened? What did you expect? Include the steps to reproduce it." },
  { value: "edit", label: "Edit", description: "Something needs correcting.", prompt: "What should change, and what should it say instead?" },
  { value: "ui", label: "UI improvement", description: "Make School View easier to use.", prompt: "What feels confusing or awkward? Describe how you’d improve it." },
  { value: "feature", label: "New feature", description: "Something School View should do.", prompt: "What would you like to do? Explain how this feature would help." },
] as const;

export type FeedbackCategory = typeof feedbackCategories[number]["value"];
export type FeedbackDraft = { category: FeedbackCategory; title: string; details: string; page: string };
export const EMPTY_FEEDBACK: FeedbackDraft = { category: "bug", title: "", details: "", page: "" };

export function readFeedbackDraft(value: unknown): FeedbackDraft {
  if (!value || typeof value !== "object") return { ...EMPTY_FEEDBACK };
  const draft = value as Partial<FeedbackDraft>;
  return {
    category: feedbackCategories.some((category) => category.value === draft.category) ? draft.category! : "bug",
    title: typeof draft.title === "string" ? draft.title.slice(0, 100) : "",
    details: typeof draft.details === "string" ? draft.details.slice(0, 1500) : "",
    page: typeof draft.page === "string" ? draft.page.slice(0, 160) : "",
  };
}

export function buildFeedbackIssue(draft: FeedbackDraft) {
  const category = feedbackCategories.find((item) => item.value === draft.category)!;
  const body = [
    `### Category\n${category.label}`,
    `### Details\n${draft.details.trim()}`,
    ...(draft.page.trim() ? [`### School View page\n${draft.page.trim()}`] : []),
  ].join("\n\n");
  return { title: `[${category.label}] ${draft.title.trim()}`, body };
}
