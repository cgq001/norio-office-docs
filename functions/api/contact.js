import { handleContact } from '../../server/contact.mjs';

export function onRequest({ request, env }) {
  return handleContact(request, env);
}
