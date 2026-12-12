import test from 'node:test';
import assert from 'node:assert/strict';
import { handleContact, smtpOptions } from '../server/contact.mjs';

const config = { QQ_SMTP_USER: 'sender@qq.com', QQ_SMTP_PASSWORD: 'test-only', CONTACT_TO: 'owner@example.com' };
function request(body, overrides = {}) {
  return new Request('https://docs.norio.top/api/contact', {
    method: 'POST', headers: { origin: 'https://docs.norio.top', 'content-type': 'application/json' },
    body: JSON.stringify(body), ...overrides,
  });
}
const valid = { contact: 'visitor@example.com', message: '请介绍 Word 接入方式。' };

test('rejects cross-origin, malformed and oversized requests without sending', async () => {
  let sends = 0;
  const options = { sendMail: async () => { sends++; }, records: new Map() };
  const attempts = [
    [request(valid, { headers: { origin: 'https://other.example', 'content-type': 'application/json' } }), 403],
    [request(valid, { headers: { 'content-type': 'application/json' } }), 403],
    [request(valid, { headers: { origin: 'https://docs.norio.top', 'content-type': 'text/plain' } }), 415],
    [request(valid, { body: '{invalid' }), 400],
    [request({ contact: ' ', message: ' ' }), 400],
    [request({ ...valid, contact: 'a@example.com\r\nBcc: someone@example.com' }), 400],
    [request({ ...valid, message: 'a'.repeat(5001) }), 400],
    [request({ ...valid, website: 'spam.example' }), 400],
    [request(valid, { body: 'a'.repeat(25000) }), 413],
  ];
  for (const [req, expected] of attempts) assert.equal((await handleContact(req, config, options)).status, expected);
  assert.equal(sends, 0);
});

test('fixes the recipient server-side and sends user content as plain text', async () => {
  let received;
  const result = await handleContact(request({ ...valid, to: 'intruder@example.com', from: 'fake@example.com' }), config, {
    records: new Map(), sendMail: async (_env, mail) => { received = mail; return { accepted: [config.CONTACT_TO] }; },
  });
  assert.equal(result.status, 200);
  assert.equal((await result.json()).ok, true);
  assert.equal(received.to, config.CONTACT_TO);
  assert.equal(received.from.address, config.QQ_SMTP_USER);
  assert.equal(received.replyTo, valid.contact);
  assert.match(received.text, /Word 接入/);
  assert.equal(received.html, undefined);
  assert.equal(received.attachments, undefined);
});

test('phone and WeChat contacts are not used as email headers', async () => {
  for (const contact of ['13800000000', '微信：norio-demo']) {
    await handleContact(request({ ...valid, contact }), config, {
      records: new Map(), sendMail: async (_env, mail) => { assert.equal(mail.replyTo, undefined); return { accepted: [config.CONTACT_TO] }; },
    });
  }
});

test('unconfigured and rejected sends never produce success or expose SMTP errors', async () => {
  assert.equal((await handleContact(request(valid), {})).status, 503);
  const response = await handleContact(request(valid), config, {
    records: new Map(), sendMail: async () => { throw new Error('private SMTP transcript test-only'); },
  });
  assert.equal(response.status, 502);
  const body = await response.text();
  assert.equal(body.includes('test-only'), false);
  assert.equal(body.includes('transcript'), false);
  const rejected = await handleContact(request(valid), config, { records: new Map(), sendMail: async () => ({ accepted: [] }) });
  assert.equal(rejected.status, 502);
});

test('limits requests before calling SMTP', async () => {
  let sends = 0;
  const options = { records: new Map(), sendMail: async () => { sends++; return { accepted: [config.CONTACT_TO] }; } };
  for (let i = 0; i < 3; i++) assert.equal((await handleContact(request(valid), config, options)).status, 200);
  const limited = await handleContact(request(valid), config, options);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '900');
  assert.equal(sends, 3);
});

test('QQ transport uses authenticated TLS without debug logging or certificate bypass', () => {
  const smtp = smtpOptions(config);
  assert.equal(smtp.host, 'smtp.qq.com');
  assert.equal(smtp.port, 465);
  assert.equal(smtp.secure, true);
  assert.equal(smtp.tls.rejectUnauthorized, true);
  assert.equal(smtp.debug, false);
});
