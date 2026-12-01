export const SCHOOL_EMAIL_DOMAIN = "heschel.org";

const schoolEmailPattern = /^[^\s@]+@heschel\.org$/i;

export function normalizeSchoolEmail(email?: string): string | null {
  if (!email) return null;

  const trimmed = email.trim();
  if (!schoolEmailPattern.test(trimmed)) return null;

  const at = trimmed.lastIndexOf("@");
  return `${trimmed.slice(0, at)}@${SCHOOL_EMAIL_DOMAIN}`;
}

export function buildGmailComposeUrl(email: string, subject: string): string | null {
  const recipient = normalizeSchoolEmail(email);
  if (!recipient) return null;

  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: recipient,
    su: subject,
  });

  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function buildGmailHistoryUrl(email: string): string | null {
  const recipient = normalizeSchoolEmail(email);
  if (!recipient) return null;

  const query = `{from:${recipient} to:${recipient} cc:${recipient}}`;
  return `https://mail.google.com/mail/#search/${encodeURIComponent(query)}`;
}
