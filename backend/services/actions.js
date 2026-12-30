export const capabilities = {
  send_email: "gmail.send",
  list_emails: "gmail.read",
  read_email: "gmail.read",
  create_calendar_event: "event.schedule",
  list_calendar_events: "event.schedule",
  publish_instagram_image: "post.instagram",
  analyze_image: "image.analyze",
};

// Only force an action when the request contains enough information for a preview.
// A model tool call is still a proposal. Execution requires a separate approval.
export function requestedAction(message) {
  const text = message.split(/\n\s*Image URL:/i)[0].trim();
  if (/\b(don['\u2019]t|do not|dont|never|without|not|draft only|how (?:can|do) i|how to)\b/i.test(text)) return;
  if (/\b(?:send|mail|email)\b/i.test(text) &&
      (/\bsend\b.{0,50}\b(?:e-?mail|mail|gmail)\b/i.test(text) ||
       /\b(?:send|e-?mail|mail)\s+(?:it\s+)?(?:to\s+)?[^\s@]+@/i.test(text))) {
    return "send_email";
  }
  if (/\b(?:create|schedule|book|add|set up)\b.{0,60}\b(?:meeting|calendar|event|appointment)\b/i.test(text)) {
    return "create_calendar_event";
  }
  if (/\b(?:post|publish|share|upload)\b/i.test(text) && /\b(?:instagram|insta|ig)\b/i.test(text)) {
    return "publish_instagram_image";
  }
}

// An explicit recipient and verbatim body are sufficient to prepare a preview
// even if the model returns prose. Do not guess a body for open-ended prompts.
export function literalEmail(message) {
  if (requestedAction(message) !== "send_email") return;
  const match = message.trim().match(/^(?:please\s+)?(?:send\s+(?:an?\s+)?(?:e-?mail|mail)|email|mail)\s+(?:to\s+)?([^\s,<>]+@[^\s,<>]+\.[a-z]{2,})[,\s]+(?:saying|with (?:the )?(?:body|message)|and say)\s*:?\s+([\s\S]+)$/i);
  if (!match) return;
  const [, to, text] = match;
  const body = text.trim().replace(/^"(.+)"$/s, "$1");
  if (!body || body.includes("Image URL:")) return;
  return { to, body, subject: body.split(/\r?\n/)[0].slice(0, 80) };
}

export function confirmedAction(message) {
  if (!message || message.status === "error") return false;
  try {
    const data = JSON.parse(message.content);
    const id = {
      send_email: data.messageId,
      create_calendar_event: data.event?.id,
      publish_instagram_image: data.mediaId,
    }[message.name];
    return data.success === true && typeof id === "string" && id.length > 0;
  } catch {
    return false;
  }
}
