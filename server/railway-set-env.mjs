// One-off: copies the backend's production settings from server/.env (and the
// Firebase service-account file it points at) into the Railway "MJShoes"
// service. Run from the project root:  node server/railway-set-env.mjs
// Needs `railway login` + `railway link` done first. Does not trigger a deploy.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
const e = dotenv.parse(fs.readFileSync(path.join(here, '.env')));

const cfg = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.railway/config.json'), 'utf8'));
const link = cfg.projects[path.dirname(here)];
if (!link) throw new Error('Run `railway link` in the project root first.');

const vars = {
  NODE_ENV: 'production',
  FRONTEND_URL: 'https://mj-shoes.vercel.app,https://www.mjshoes.xyz,https://mjshoes.xyz',
  SITE_URL: 'https://mj-shoes.vercel.app',
  FIREBASE_PROJECT_ID: e.FIREBASE_PROJECT_ID,
  FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(JSON.parse(fs.readFileSync(e.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'))),
  RAZORPAY_KEY_ID: e.RAZORPAY_KEY_ID,
  RAZORPAY_SECRET: e.RAZORPAY_SECRET,
  SMTP_HOST: e.SMTP_HOST,
  SMTP_PORT: e.SMTP_PORT,
  SMTP_SECURE: e.SMTP_SECURE,
  SMTP_USER: e.SMTP_USER,
  SMTP_PASS: e.SMTP_PASS,
  EMAIL_FROM: e.EMAIL_FROM,
  REDIS_URL: '${{Redis.REDIS_URL}}',
  LOG_LEVEL: 'info',
};
const empty = Object.keys(vars).filter(k => !vars[k]);
if (empty.length) throw new Error('Missing in server/.env: ' + empty.join(', '));

const res = await fetch('https://backboard.railway.com/graphql/v2', {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + cfg.user.accessToken, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    query: 'mutation($i: VariableCollectionUpsertInput!) { variableCollectionUpsert(input: $i) }',
    variables: { i: { projectId: link.project, environmentId: link.environment, serviceId: link.service, variables: vars, skipDeploys: true } },
  }),
});
const out = await res.json();
if (out.errors) throw new Error(JSON.stringify(out.errors));
console.log(`Set ${Object.keys(vars).length} variables on Railway service ${link.service}: ${Object.keys(vars).join(', ')}`);
