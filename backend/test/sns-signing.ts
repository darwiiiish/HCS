import { createSign, generateKeyPairSync, KeyObject } from 'node:crypto';
import { SnsMessage, SnsVerifier, stringToSign } from '../src/messages/sns';

/**
 * Signs SNS messages the way SNS does, with a key of the tests' own, and a
 * verifier that trusts that key as SNS's certificate.
 */
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
export const TEST_CERT_URL = 'https://sns.eu-west-1.amazonaws.com/SimpleNotificationService-test.pem';

export function testSnsVerifier(): SnsVerifier {
  const pem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
  return new SnsVerifier(async (url) => {
    if (url !== TEST_CERT_URL) throw new Error(`unexpected certificate ${url}`);
    return pem;
  });
}

let sequence = 0;

export function signedSnsMessage(
  overrides: Partial<SnsMessage> = {},
  key: KeyObject = privateKey,
): SnsMessage {
  const message: SnsMessage = {
    Type: 'Notification',
    MessageId: `sns-${++sequence}`,
    TopicArn: 'arn:aws:sns:eu-west-1:123:hcs-inbound',
    Message: '{"hello":"world"}',
    Timestamp: new Date().toISOString(),
    SignatureVersion: '2',
    Signature: '',
    SigningCertURL: TEST_CERT_URL,
    ...overrides,
  };
  const algorithm = message.SignatureVersion === '1' ? 'RSA-SHA1' : 'RSA-SHA256';
  message.Signature = createSign(algorithm).update(stringToSign(message)).sign(key, 'base64');
  return message;
}
