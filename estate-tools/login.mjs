import { request, submit, form } from './client.mjs';
submit(async (values) => {
  await request('/admin/auth/login', values);
  form.reset();
  location.href = 'security.html';
});
