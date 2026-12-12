import nodemailer from 'nodemailer';
import { resolve4 } from 'node:dns/promises';

const MAX_BODY_BYTES = 24 * 1024;
const WINDOW_MS = 15 * 60 * 1000;
const recentRequests = new Map();
const mailbox = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9.-]*[A-Z0-9])?\.[A-Z]{2,}$/i;

function json(status, message, extra = {}) {
  return Response.json({ ok: status === 200, message, ...extra }, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

async function readJson(request) {
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) throw new Error('body-size');
  if (!request.body) throw new Error('body-json');
  const reader = request.body.getReader();
  const chunks = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) { await reader.cancel(); throw new Error('body-size'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const body = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body)); }
  catch { throw new Error('body-json'); }
}

function reserve(ip, records, now) {
  for (const [key, record] of records) if (record.expires <= now) records.delete(key);
  const record = records.get(ip);
  if (record) {
    if (record.count >= 3) return false;
    record.count++;
  } else {
    if (records.size >= 5000) return false;
    records.set(ip, { count: 1, expires: now + WINDOW_MS });
  }
  return true;
}

export function smtpOptions(env) {
  return {
    host: 'smtp.qq.com', port: 465, secure: true,
    auth: { user: env.QQ_SMTP_USER, pass: env.QQ_SMTP_PASSWORD },
    tls: { servername: 'smtp.qq.com', minVersion: 'TLSv1.2', rejectUnauthorized: true },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
    logger: false, debug: false,
    disableFileAccess: true, disableUrlAccess: true,
  };
}

export async function sendSmtp(env, mail, getSocket) {
  // Workers exposes virtual network interfaces. Resolve the fixed SMTP host
  // directly so Nodemailer does not discard IPv4 based on that interface table.
  // TLS still verifies smtp.qq.com through the explicit servername option.
  const config = smtpOptions(env);
  if (getSocket) config.getSocket = getSocket;
  else {
    const addresses = await resolve4('smtp.qq.com');
    if (!addresses.length) throw Object.assign(new Error('smtp-dns'), { code: 'EDNS', command: 'CONN' });
    config.host = addresses[0];
  }
  const transport = nodemailer.createTransport(config);
  try {
    return await transport.sendMail({ ...mail, signal: AbortSignal.timeout(25000) });
  } finally { transport.close(); }
}

// Both the Pages Function and the local preview use this handler.
export async function handleContact(request, env, options = {}) {
  if (request.method !== 'POST') {
    const response = json(405, '请通过联系表单提交。');
    response.headers.set('Allow', 'POST');
    return response;
  }
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(request.url).origin) return json(403, '请从本站联系页面提交。');
  if (request.headers.get('sec-fetch-site') === 'cross-site') return json(403, '请从本站联系页面提交。');
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) return json(415, '提交格式不正确。');
  let data;
  try { data = await readJson(request); }
  catch (error) { return json(error.message === 'body-size' ? 413 : 400, error.message === 'body-size' ? '咨询内容过长，请缩短后提交。' : '提交内容格式不正确。'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return json(400, '请填写联系方式和咨询内容。');
  // A hidden field catches simple form crawlers without sending their messages.
  if (data.website) return json(400, '提交未通过，请刷新页面后重试。');
  const contact = typeof data.contact === 'string' ? data.contact.trim() : '';
  const message = typeof data.message === 'string' ? data.message.trim() : '';
  if (!contact || contact.length > 160 || /[\u0000-\u001f\u007f]/.test(contact)) return json(400, '请填写有效的联系方式，最多 160 个字符。');
  if (!message || message.length > 5000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(message)) return json(400, '请填写有效的咨询内容，最多 5000 个字符。');
  const sender = typeof env.QQ_SMTP_USER === 'string' ? env.QQ_SMTP_USER.trim() : '';
  const recipient = typeof env.CONTACT_TO === 'string' ? env.CONTACT_TO.trim() : '';
  if (!mailbox.test(sender) || !sender.endsWith('@qq.com') || !env.QQ_SMTP_PASSWORD || !mailbox.test(recipient)) return json(503, '暂时无法提交，请直接通过网站上的邮箱联系我们。');
  const ip = request.headers.get('cf-connecting-ip') || 'unknown';
  if (!reserve(ip, options.records || recentRequests, Date.now())) {
    const response = json(429, '提交较频繁，请稍后再试，或直接通过邮箱联系我们。');
    response.headers.set('Retry-After', '900');
    return response;
  }
  const mail = {
    from: { name: 'Norio Office 官网', address: sender },
    to: recipient,
    subject: 'Norio Office 官网咨询',
    text: `收到一条来自 Norio Office 官网的咨询。\n\n联系方式：${contact}\n\n咨询内容：\n${message}\n\n---\n提交时间：${new Date().toISOString()}\n`,
    disableFileAccess: true, disableUrlAccess: true,
  };
  if (mailbox.test(contact)) mail.replyTo = contact;
  try {
    const info = await (options.sendMail || sendSmtp)({ ...env, QQ_SMTP_USER: sender }, mail);
    if (!info?.accepted?.some(address => String(address).toLowerCase() === recipient.toLowerCase())) throw new Error('not-accepted');
    return json(200, '提交成功，感谢你的留言。');
  } catch (error) {
    // Never return or log the SMTP credentials, contact details or SMTP transcript.
    const codes = ['ETIMEDOUT', 'ECONNECTION', 'ESOCKET', 'EDNS', 'EAUTH', 'EENVELOPE', 'EMESSAGE', 'EABORT'];
    const commands = ['CONN', 'AUTH', 'AUTH PLAIN', 'AUTH LOGIN', 'MAIL FROM', 'RCPT TO', 'DATA'];
    console.error('Contact email delivery failed', {
      code: codes.includes(error?.code) ? error.code : 'UNKNOWN',
      stage: commands.includes(error?.command) ? error.command : 'UNKNOWN',
      responseCode: Number.isInteger(error?.responseCode) ? error.responseCode : null,
    });
    return json(502, '暂时未能确认发送结果，请稍后再试，或直接通过邮箱联系我们。');
  }
}
