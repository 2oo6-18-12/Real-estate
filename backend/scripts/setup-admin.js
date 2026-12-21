import { confirm, input, password } from '@inquirer/prompts';
import { createAccount, validEmail } from '../src/services/admin.service.js';

const accounts = [];
do {
  const email = (
    await input({
      message: 'Admin email',
      validate: (value) =>
        (validEmail(value.trim()) &&
          !accounts.some((a) => a.email === value.trim().toLowerCase())) ||
        'Enter a unique email address.',
    })
  )
    .trim()
    .toLowerCase();
  const secret = await password({
    message: 'Password (15–128 characters)',
    validate: (value) =>
      (value.length >= 15 && value.length <= 128) || 'Use 15–128 characters.',
  });
  await password({
    message: 'Repeat password',
    validate: (value) => value === secret || 'Passwords differ.',
  });
  accounts.push(await createAccount(email, secret));
} while (
  await confirm({ message: 'Add another administrator?', default: false })
);

console.log('Set this private value in backend/.env');
console.log(`ADMIN_ACCOUNTS='${JSON.stringify(accounts)}'`);
