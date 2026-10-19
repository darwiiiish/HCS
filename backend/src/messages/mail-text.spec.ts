import { acknowledgement, replyEmail } from './mail-templates';
import {
  messageIdsIn,
  normaliseSubject,
  referencesHeader,
  replySubject,
  sanitizeEmailHtml,
  sesMessageIdHeader,
  stripQuotedReply,
} from './mail-text';
import { retryDelayMs } from './outbox.service';

describe('subjects', () => {
  it('matches a reply to its thread whatever the mail app put in front', () => {
    expect(normaliseSubject('Re: RE: Fwd:  Booking a  stall ')).toBe('booking a stall');
    expect(normaliseSubject('AW: Booking a stall')).toBe('booking a stall');
    expect(normaliseSubject('رد: حجز')).toBe('حجز');
  });

  it('adds one "Re:" only', () => {
    expect(replySubject('Booking')).toBe('Re: Booking');
    expect(replySubject('Re: Booking')).toBe('Re: Booking');
  });
});

describe('stripQuotedReply', () => {
  it('drops what Gmail quotes below a reply', () => {
    const text = [
      'Thanks, Tuesday works.',
      '',
      'On Sat, 18 Oct 2026 at 10:00, HCS <HCS@horsecaresolutions.com> wrote:',
      '> Would Tuesday suit you?',
    ].join('\n');
    expect(stripQuotedReply(text)).toBe('Thanks, Tuesday works.');
  });

  it('drops a "wrote:" line wrapped over two lines', () => {
    const text = 'Yes please.\n\nOn Sat, 18 Oct 2026 at 10:00, HCS\n<HCS@horsecaresolutions.com> wrote:\n> Hi';
    expect(stripQuotedReply(text)).toBe('Yes please.');
  });

  it("drops Outlook's quoted header block", () => {
    const text = 'Fine.\r\n\r\nFrom: HCS <HCS@horsecaresolutions.com>\r\nSent: Saturday\r\nSubject: Re: x';
    expect(stripQuotedReply(text)).toBe('Fine.');
  });

  it('drops Arabic Gmail quotes', () => {
    const text = 'شكرًا\n\nفي السبت، 18 أكتوبر 2026، كتب HCS <HCS@horsecaresolutions.com>:\n> مرحبا';
    expect(stripQuotedReply(text)).toBe('شكرًا');
  });

  it('keeps everything when there is nothing but quotes', () => {
    expect(stripQuotedReply('> only a quote')).toBe('> only a quote');
    expect(stripQuotedReply('A new message, no history.')).toBe('A new message, no history.');
  });
});

describe('sanitizeEmailHtml', () => {
  it('keeps formatting and links, and removes scripts, styles and images', () => {
    const html =
      '<p onclick="x()">Hi <b>there</b><script>alert(1)</script><img src="http://track/x.gif">' +
      '<a href="javascript:alert(1)">bad</a><a href="https://club.example">good</a></p>';
    const safe = sanitizeEmailHtml(html);
    expect(safe).toContain('<b>there</b>');
    expect(safe).toContain('href="https://club.example"');
    expect(safe).toContain('rel="noopener noreferrer"');
    expect(safe).not.toMatch(/script|onclick|img|javascript/);
  });
});

describe('threading headers', () => {
  it('reads message ids out of References and In-Reply-To', () => {
    expect(messageIdsIn('<a@x> <b@y>\r\n <c@z>')).toEqual(['<a@x>', '<b@y>', '<c@z>']);
    expect(messageIdsIn(['<a@x>', '<b@y>'])).toEqual(['<a@x>', '<b@y>']);
    expect(messageIdsIn(undefined)).toEqual([]);
  });

  it("names SES's Message-ID by region, us-east-1 being the odd one", () => {
    expect(sesMessageIdHeader('0102abc', 'eu-west-1')).toBe('<0102abc@eu-west-1.amazonses.com>');
    expect(sesMessageIdHeader('0100abc', 'us-east-1')).toBe('<0100abc@email.amazonses.com>');
  });

  it('keeps References short and without repeats', () => {
    expect(referencesHeader([])).toBeUndefined();
    expect(referencesHeader(['<a@x>', '<a@x>', '<b@x>'])).toBe('<a@x> <b@x>');
    const many = Array.from({ length: 30 }, (_, i) => `<${i}@x>`);
    expect(referencesHeader(many)!.split(' ')).toHaveLength(20);
  });
});

describe('the club’s emails', () => {
  it('confirms a contact form in the page’s language, quoting the message', () => {
    const en = acknowledgement('en', 'Sara', 'Booking', 'Is there room?', 'HCS');
    expect(en.subject).toBe('Re: Booking');
    expect(en.text).toContain('Hello Sara');
    expect(en.text).toContain('> Is there room?');
    expect(acknowledgement('ar', 'سارة', 'حجز', 'هل يوجد مكان؟', 'HCS').text).toContain('مرحبًا سارة');
  });

  it('quotes what a reply answers, and tells members about the app', () => {
    const text = replyEmail('Yes, Tuesday.', 'HCS', { name: 'Sara', at: new Date(0), text: 'When?' }, true);
    expect(text).toMatch(/^Yes, Tuesday\.\n\n— HCS/);
    expect(text).toContain('HCS app');
    expect(text).toContain('Sara wrote:\n> When?');
    expect(replyEmail('Yes.', 'HCS', null, false)).toBe('Yes.\n\n— HCS');
  });
});

describe('retryDelayMs', () => {
  it('waits longer after each failure, up to an hour', () => {
    expect(retryDelayMs(1)).toBe(30_000);
    expect(retryDelayMs(2)).toBe(60_000);
    expect(retryDelayMs(20)).toBe(60 * 60_000);
  });
});
