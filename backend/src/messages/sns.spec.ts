import { generateKeyPairSync } from 'node:crypto';
import { signedSnsMessage, TEST_CERT_URL as CERT_URL, testSnsVerifier } from '../../test/sns-signing';
import { isSnsCertUrl, isSnsUrl, parseSnsMessage } from './sns';

describe('SnsVerifier', () => {
  const verifier = testSnsVerifier();

  it('accepts a message SNS signed, with SHA-256 or SHA-1', async () => {
    expect(await verifier.verify(signedSnsMessage())).toBe(true);
    expect(await verifier.verify(signedSnsMessage({ SignatureVersion: '1' }))).toBe(true);
    expect(await verifier.verify(signedSnsMessage({ Subject: 'Amazon SES Email Receipt' }))).toBe(true);
  });

  it('accepts a subscription confirmation, which signs other fields', async () => {
    const message = signedSnsMessage({
      Type: 'SubscriptionConfirmation',
      Token: 'token',
      SubscribeURL: 'https://sns.eu-west-1.amazonaws.com/?Action=ConfirmSubscription',
    });
    expect(await verifier.verify(message)).toBe(true);
  });

  it('refuses a message changed after signing', async () => {
    const message = signedSnsMessage();
    expect(await verifier.verify({ ...message, Message: '{"hello":"forged"}' })).toBe(false);
    expect(await verifier.verify({ ...message, TopicArn: 'arn:aws:sns:eu-west-1:666:evil' })).toBe(false);
  });

  it('refuses a message signed with another key', async () => {
    const other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
    expect(await verifier.verify(signedSnsMessage({}, other))).toBe(false);
  });

  it('refuses certificates that are not on an SNS address', async () => {
    const message = signedSnsMessage({ SigningCertURL: 'https://evil.example/cert.pem' });
    expect(await verifier.verify(message)).toBe(false);
    expect(await verifier.verify(signedSnsMessage({ SignatureVersion: '3' }))).toBe(false);
  });
});

describe('SNS addresses', () => {
  it('knows SNS certificate addresses from look-alikes', () => {
    expect(isSnsCertUrl(CERT_URL)).toBe(true);
    expect(isSnsCertUrl('http://sns.eu-west-1.amazonaws.com/x.pem')).toBe(false);
    expect(isSnsCertUrl('https://sns.eu-west-1.amazonaws.com.evil.example/x.pem')).toBe(false);
    expect(isSnsCertUrl('https://sns.eu-west-1.amazonaws.com/x.txt')).toBe(false);
    expect(isSnsCertUrl('not a url')).toBe(false);
    expect(isSnsUrl('https://sns.us-east-1.amazonaws.com/?Action=ConfirmSubscription')).toBe(true);
    expect(isSnsUrl('https://evil.example/?Action=ConfirmSubscription')).toBe(false);
  });

  it('reads a body posted as text or as JSON, and nothing else', () => {
    const message = signedSnsMessage();
    expect(parseSnsMessage(JSON.stringify(message))).toEqual(message);
    expect(parseSnsMessage(message)).toEqual(message);
    expect(parseSnsMessage('not json')).toBeNull();
    expect(parseSnsMessage({ Type: 'Notification' })).toBeNull();
  });
});
