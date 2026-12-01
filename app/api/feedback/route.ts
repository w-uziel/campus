import { buildFeedbackIssue, feedbackCategories, type FeedbackDraft } from "@/lib/feedback";

export const runtime = "nodejs";

// Bound anonymous submissions per server instance without keeping report contents.
const submissions = new Map<string, { count: number; expires: number }>();
const WINDOW_MS = 60_000;

function reply(error: string, status: number) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return reply("Please submit feedback from School View.", 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply("Send feedback as JSON.", 415);

  // Read a bounded body, even when Content-Length is missing or incorrect.
  if (!request.body) return reply("Add a title and details to your feedback.", 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 12_000) {
        await reader.cancel();
        return reply("This feedback is too long. Shorten it and try again.", 413);
      }
      chunks.push(value);
    }
  } catch { return reply("Couldn’t read your feedback. Please try again.", 400); }

  let value: unknown;
  try {
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    value = JSON.parse(new TextDecoder().decode(bytes));
  } catch { return reply("Couldn’t read your feedback. Please try again.", 400); }

  if (!value || typeof value !== "object" || Array.isArray(value)) return reply("Add a title and details to your feedback.", 400);
  const draft = value as Partial<FeedbackDraft>;
  if (!feedbackCategories.some((item) => item.value === draft.category)
    || typeof draft.title !== "string" || !draft.title.trim() || draft.title.length > 100
    || typeof draft.details !== "string" || !draft.details.trim() || draft.details.length > 1500
    || typeof draft.page !== "string" || draft.page.length > 160) {
    return reply("Choose a feedback category and add a title and details within the field limits.", 400);
  }

  const token = process.env.CAMPUS_FEEDBACK_GITHUB_TOKEN?.trim();
  const emailKey = process.env.RESEND_API_KEY?.trim();
  const emailFrom = process.env.CAMPUS_FEEDBACK_EMAIL_FROM?.trim();
  const emailConfigured = Boolean(emailKey && emailFrom);
  if (!token && !emailConfigured) return reply("Feedback delivery isn’t available yet. Your draft is kept here; please try again later.", 503);

  const now = Date.now();
  for (const [key, entry] of submissions) if (entry.expires <= now) submissions.delete(key);
  const client = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const entry = submissions.get(client) ?? { count: 0, expires: now + WINDOW_MS };
  if (entry.count >= 5 || (!submissions.has(client) && submissions.size >= 5000)) {
    return Response.json({ error: "You’ve sent several reports. Wait a minute before sending another." }, { status: 429, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
  }
  entry.count += 1;
  submissions.set(client, entry);

  const issue = buildFeedbackIssue(draft as FeedbackDraft);
  const deliveries: { name: "github" | "email"; send: () => Promise<boolean> }[] = [];
  if (token) deliveries.push({ name: "github", send: async () => {
    const response = await fetch("https://api.github.com/repos/w-uziel/campus/issues", {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "SchoolView-Feedback",
      },
      body: JSON.stringify(issue),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (response.status !== 201) return false;
    const result: unknown = await response.json();
    return Boolean(result && typeof result === "object" && "number" in result && typeof result.number === "number" && Number.isSafeInteger(result.number) && result.number > 0);
  } });
  if (emailConfigured) deliveries.push({ name: "email", send: async () => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${emailKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: emailFrom,
        // Keep the destination server-owned; never accept recipients from visitors.
        to: ["william.m.uziel@gmail.com"],
        subject: `School View Feedback: ${issue.title.replace(/[\r\n]+/g, " ")}`,
        text: `${issue.title}\n\n${issue.body}`,
      }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    if (!response.ok) return false;
    const result: unknown = await response.json();
    return Boolean(result && typeof result === "object" && "id" in result && typeof result.id === "string" && result.id.trim());
  } });

  const results = await Promise.allSettled(deliveries.map((delivery) => delivery.send()));
  const receipt: { github: boolean | null; email: boolean | null } = { github: null, email: null };
  results.forEach((result, index) => {
    const name = deliveries[index].name;
    receipt[name] = result.status === "fulfilled" && result.value;
    if (!receipt[name]) console.warn(`School View feedback: ${name} delivery could not be confirmed.`);
  });
  if (!receipt.github && !receipt.email) return reply("We couldn’t confirm delivery. Keep your draft and check back later before sending again.", 502);
  // A confirmed receipt avoids prompting a repeat that would duplicate feedback.
  return Response.json({ ok: true, delivery: receipt }, { headers: { "Cache-Control": "no-store" } });
}
