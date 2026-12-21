import { apiOrigin } from './config.mjs';
export const api = apiOrigin.replace(/\/$/, '') + '/api';
export const notice = document.querySelector('#notice');
export const form = document.querySelector('form');
export async function request(path, body) {
  const r = await fetch(api + path, {
    credentials: 'same-origin',
    ...(body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (!r.ok)
    throw Error(
      r.status === 401
        ? 'Sign in with an administrator account.'
        : 'Request unavailable (' + r.status + ').'
    );
  return r.json();
}
export function node(tag, text) {
  const n = document.createElement(tag);
  n.textContent = text;
  return n;
}
export function submit(fn) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    notice.textContent = '';
    try {
      await fn(Object.fromEntries(new FormData(form)));
    } catch (error) {
      notice.textContent = error.message;
    }
  });
}
