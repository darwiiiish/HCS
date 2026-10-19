import { createVerify } from 'node:crypto';

/** An Amazon SNS message, as SNS posts it to an HTTPS subscription. */
export interface SnsMessage {
  Type: 'Notification' | 'SubscriptionConfirmation' | 'UnsubscribeConfirmation';
  MessageId: string;
  TopicArn: string;
  Message: string;
  Timestamp: string;
  SignatureVersion: string;
  Signature: string;
  SigningCertURL: string;
  Subject?: string;
  Token?: string;
  SubscribeURL?: string;
}

/** Downloads a signing certificate (PEM); replaced in tests. */
export type CertFetcher = (url: string) => Promise<string>;

/**
 * Whether [url] is one of SNS's own certificate addresses. Anything else
 * would let a forger sign with a certificate of their own.
 */
export function isSnsCertUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  return (
    parsed.protocol === 'https:' &&
    /^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$/.test(parsed.hostname) &&
    parsed.pathname.endsWith('.pem')
  );
}

/** Whether [url] is an SNS address (for confirming a subscription). */
export function isSnsUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' &&
      /^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$/.test(parsed.hostname)
    );
  } catch {
    return false;
  }
}

/** The text SNS signed: the message's fields, in SNS's documented order. */
export function stringToSign(message: SnsMessage): string {
  const keys =
    message.Type === 'Notification'
      ? ['Message', 'MessageId', 'Subject', 'Timestamp', 'TopicArn', 'Type']
      : ['Message', 'MessageId', 'SubscribeURL', 'Timestamp', 'Token', 'TopicArn', 'Type'];
  const fields = message as unknown as Record<string, string | undefined>;
  return keys
    .filter((key) => fields[key] !== undefined)
    .map((key) => `${key}\n${fields[key]}\n`)
    .join('');
}

/** Reads a posted body as an SNS message, or null if it is not one. */
export function parseSnsMessage(body: unknown): SnsMessage | null {
  let value: unknown = body;
  if (typeof body === 'string') {
    try {
      value = JSON.parse(body);
    } catch {
      return null;
    }
  }
  if (typeof value !== 'object' || value === null) return null;
  const message = value as Partial<SnsMessage>;
  const required = [
    message.Type,
    message.MessageId,
    message.TopicArn,
    message.Message,
    message.Timestamp,
    message.SignatureVersion,
    message.Signature,
    message.SigningCertURL,
  ];
  return required.every((field) => typeof field === 'string')
    ? (message as SnsMessage)
    : null;
}

/**
 * Checks an SNS message really came from SNS: its signing certificate is
 * one of SNS's, and its signature matches its content. Certificates are
 * kept once fetched, since SNS signs with the same one for months.
 */
export class SnsVerifier {
  private readonly certs = new Map<string, Promise<string>>();

  constructor(private readonly fetchCert: CertFetcher = fetchText) {}

  async verify(message: SnsMessage): Promise<boolean> {
    if (!isSnsCertUrl(message.SigningCertURL)) return false;
    const algorithm =
      message.SignatureVersion === '1'
        ? 'RSA-SHA1'
        : message.SignatureVersion === '2'
          ? 'RSA-SHA256'
          : null;
    if (!algorithm) return false;
    let cert: string;
    try {
      cert = await this.cert(message.SigningCertURL);
    } catch {
      return false;
    }
    try {
      return createVerify(algorithm)
        .update(stringToSign(message), 'utf8')
        .verify(cert, message.Signature, 'base64');
    } catch {
      return false;
    }
  }

  private cert(url: string): Promise<string> {
    let cert = this.certs.get(url);
    if (!cert) {
      cert = this.fetchCert(url);
      this.certs.set(url, cert);
      // A failed download is tried again next time.
      cert.catch(() => this.certs.delete(url));
    }
    return cert;
  }
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
}
