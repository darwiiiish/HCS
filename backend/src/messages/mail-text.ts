import sanitizeHtml from 'sanitize-html';

/**
 * Plain helpers for reading and writing email, kept apart from SES and the
 * database so they are easy to test.
 */

/** "Re: Fwd: RE:  Booking " -> "booking": for matching a reply to its thread. */
export function normaliseSubject(subject: string): string {
  return subject
    .replace(/^(\s*(re|fw|fwd|aw|wg|sv|vs|رد|إعادة توجيه)\s*(\[\d+\])?\s*:\s*)+/giu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** "Re: <subject>", without stacking "Re: Re: ...". */
export function replySubject(subject: string): string {
  return /^\s*re\s*:/i.test(subject) ? subject : `Re: ${subject}`;
}

/**
 * The new text of an email reply, without the quoted history mail apps add
 * below it ("On Tue, ... wrote:", "> ..." lines, Outlook's "From: ..."
 * block). Falls back to the whole text if that would leave nothing.
 */
export function stripQuotedReply(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const kept: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const next = lines[i + 1] ?? '';
    if (
      // Gmail / Apple Mail, sometimes wrapped over two lines.
      /^On .+wrote:\s*$/i.test(line) ||
      (/^On .+/i.test(line) && /wrote:\s*$/i.test(next)) ||
      // Gmail in Arabic and Hebrew.
      /كتب.*:\s*$/u.test(line) ||
      /כתב.*:\s*$/u.test(line) ||
      // Outlook.
      /^-{2,}\s*Original Message\s*-{2,}/i.test(line) ||
      /^_{10,}\s*$/.test(line) ||
      (/^From:\s/i.test(line) && /^(Sent|Date):\s/i.test(next))
    ) {
      break;
    }
    if (/^>/.test(line)) continue;
    kept.push(line);
  }
  const reply = kept.join('\n').trim();
  return reply || text.trim();
}

/** HTML safe to show in the admin website: formatting and links only. */
export function sanitizeEmailHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      'p', 'br', 'div', 'span', 'b', 'strong', 'i', 'em', 'u', 'a', 'ul', 'ol',
      'li', 'blockquote', 'pre', 'code', 'h1', 'h2', 'h3', 'h4', 'table',
      'thead', 'tbody', 'tr', 'td', 'th', 'hr',
    ],
    allowedAttributes: { a: ['href', 'target', 'rel'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { target: '_blank', rel: 'noopener noreferrer' }),
    },
  });
}

/** Every <message-id> in a References or In-Reply-To header. */
export function messageIdsIn(header: string | string[] | undefined): string[] {
  const text = Array.isArray(header) ? header.join(' ') : header ?? '';
  return text.match(/<[^<>\s]+>/g) ?? [];
}

/**
 * The Message-ID header SES gave an email it sent, from the id SendEmail
 * returned. SES writes its own Message-ID, so ours cannot be chosen; this is
 * what a reply's In-Reply-To will name.
 */
export function sesMessageIdHeader(sesMessageId: string, region: string): string {
  const host = region === 'us-east-1' ? 'email' : region;
  return `<${sesMessageId}@${host}.amazonses.com>`;
}

/** Longest a reference chain gets before the oldest ids are dropped. */
const MAX_REFERENCES = 20;

/** The References header for a reply to the thread whose ids are [ids]. */
export function referencesHeader(ids: string[]): string | undefined {
  const unique = [...new Set(ids)].slice(-MAX_REFERENCES);
  return unique.length ? unique.join(' ') : undefined;
}
