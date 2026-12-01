import type { Metadata } from "next";
import { FeedbackForm } from "@/components/feedback-form";

export const metadata: Metadata = { title: "Feedback" };

export default function FeedbackPage() {
  return <main className="page-shell feedback-page">
    <div className="page-heading"><div><p className="eyebrow">Have a say</p><h1>Make School View better.</h1><p className="page-subtitle">Found a bug? Have an idea? Leave a note.</p></div></div>
    <FeedbackForm />
  </main>;
}
