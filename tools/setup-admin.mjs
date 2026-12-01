#!/usr/bin/env node
// Encrypts a GitHub fine-grained token with your admin password and writes
// public/admin-key.json. Commit that file; the token itself never is.
//
// Token to create: https://github.com/settings/personal-access-tokens/new
//   Repository access: Only select repositories -> AlexandruPoly.github.io
//   Permissions:       Contents -> Read and write  (nothing else)
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { sealToken, openVault } from '../src/vault.ts';

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(question)) rl.output.write(s);
        else if (s.includes('\n') || s.includes('\r')) rl.output.write('\n');
        else rl.output.write('*');
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

const token = await ask('GitHub fine-grained token (github_pat_...): ', true);
if (!/^(github_pat_|ghp_)/.test(token)) {
  console.error('That does not look like a GitHub token.');
  process.exit(1);
}
const password = await ask('Admin password (16+ chars, use a passphrase): ', true);
if (password.length < 16) {
  console.error('Too short. The encrypted file is public, so the password has to resist offline guessing.');
  process.exit(1);
}
const again = await ask('Repeat password: ', true);
if (again !== password) {
  console.error('Passwords do not match.');
  process.exit(1);
}

console.log('Encrypting (PBKDF2, 900k iterations)…');
const vault = await sealToken(token, password);
if ((await openVault(vault, password)) !== token) throw new Error('Round-trip check failed');
writeFileSync(new URL('../public/admin-key.json', import.meta.url), JSON.stringify(vault, null, 2) + '\n');
console.log('Wrote public/admin-key.json. Commit and push it, then open /#/admin.');
