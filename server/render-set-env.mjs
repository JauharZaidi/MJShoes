// One-off: copies the backend's secrets from server/.env (and the Firebase
// service-account file it points at) into the Render "mjshoes-api" service
// created from render.yaml, then starts a deploy. Run from the project root:
//   RENDER_API_KEY=rnd_... node server/render-set-env.mjs
// The key comes from Render → Account Settings → API Keys.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const SERVICE_NAME = 'mjshoes-api';
const API = 'https://api.render.com/v1';

const apiKey = process.env.RENDER_API_KEY;
if (!apiKey) throw new Error('Set RENDER_API_KEY (Render → Account Settings → API Keys).');

const here = path.dirname(fileURLToPath(import.meta.url));
const e = dotenv.parse(fs.readFileSync(path.join(here, '.env')));

const vars = {
  FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify(JSON.parse(fs.readFileSync(e.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'))),
  RAZORPAY_KEY_ID: e.RAZORPAY_KEY_ID,
  RAZORPAY_SECRET: e.RAZORPAY_SECRET,
  BREVO_API_KEY: e.BREVO_API_KEY,
};
const empty = Object.keys(vars).filter(k => !vars[k]);
if (empty.length) throw new Error('Missing in server/.env: ' + empty.join(', '));
// Only set once Razorpay webhooks are configured; skipping it keeps the
// existing value (if any) on Render untouched.
if (e.RAZORPAY_WEBHOOK_SECRET) vars.RAZORPAY_WEBHOOK_SECRET = e.RAZORPAY_WEBHOOK_SECRET;

async function render(method, urlPath, body) {
  const res = await fetch(API + urlPath, {
    method,
    headers: { Authorization: 'Bearer ' + apiKey, Accept: 'application/json', 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) throw new Error(`${method} ${urlPath} → ${res.status}: ${await res.text()}`);
  return res.json();
}

const found = (await render('GET', `/services?name=${SERVICE_NAME}&limit=20`)).map(r => r.service).filter(s => s.name === SERVICE_NAME);
if (found.length !== 1) throw new Error(`Expected one Render service named ${SERVICE_NAME}, found ${found.length}. Create it from render.yaml first.`);
const serviceId = found[0].id;

for (const [key, value] of Object.entries(vars)) {
  await render('PUT', `/services/${serviceId}/env-vars/${key}`, { value });
}
const deploy = await render('POST', `/services/${serviceId}/deploys`, {});
console.log(`Set ${Object.keys(vars).join(', ')} on ${SERVICE_NAME} (${serviceId}) and started deploy ${deploy.id}.`);
