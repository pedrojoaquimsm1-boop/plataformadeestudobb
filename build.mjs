// Gera env.js com a configuração pública do Firebase a partir de variáveis de ambiente.
// Na Vercel: Settings > Environment Variables. Local: copie .env.example para .env.
import fs from 'node:fs';
const env = { ...process.env };
try {
  for (const l of fs.readFileSync('.env', 'utf8').split('\n')) {
    const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !(m[1] in env)) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch {}
const keys = ['FIREBASE_API_KEY','FIREBASE_AUTH_DOMAIN','FIREBASE_PROJECT_ID','FIREBASE_STORAGE_BUCKET','FIREBASE_MESSAGING_SENDER_ID','FIREBASE_APP_ID'];
const cfg = {};
for (const k of keys) if (env[k]) cfg[k] = env[k];
fs.writeFileSync('env.js', 'window.__ENV=' + JSON.stringify(cfg) + ';\n');
console.log(cfg.FIREBASE_API_KEY ? 'env.js gerado com a configuração do Firebase' : 'AVISO: FIREBASE_API_KEY ausente, o site abrirá sem login (modo local)');
