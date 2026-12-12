import { connect } from 'cloudflare:sockets';
import { handleContact, sendSmtp } from '../../server/contact.mjs';
import { smtpSocket } from '../../server/cloudflare-smtp.mjs';

export function onRequest({ request, env }) {
  return handleContact(request, env, {
    sendMail: (config, mail) => sendSmtp(config, mail, smtpSocket(connect)),
  });
}
