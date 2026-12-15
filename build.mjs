// Public Neon endpoints only. Never expose database credentials.
import fs from 'node:fs';
const env = {...process.env};
try {
  for (const line of fs.readFileSync('.env','utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in env)) env[m[1]] = m[2].replace(/^["']|["']$/g,'');
  }
} catch {}
const cfg = {
  NEON_AUTH_URL: env.NEON_AUTH_URL || 'https://ep-frosty-morning-amlnwad3.neonauth.c-5.us-east-1.aws.neon.tech/neondb/auth',
  NEON_DATA_API_URL: env.NEON_DATA_API_URL || 'https://ep-frosty-morning-amlnwad3.apirest.c-5.us-east-1.aws.neon.tech/neondb/rest/v1'
};
// Retain legacy public settings during the transition until auth.js is replaced.
for (const k of ['FIREBASE_API_KEY','FIREBASE_AUTH_DOMAIN','FIREBASE_PROJECT_ID','FIREBASE_STORAGE_BUCKET','FIREBASE_MESSAGING_SENDER_ID','FIREBASE_APP_ID']) if(env[k]) cfg[k]=env[k];
fs.writeFileSync('env.js','window.__ENV='+JSON.stringify(cfg)+';\n');
