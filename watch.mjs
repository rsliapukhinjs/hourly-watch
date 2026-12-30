import { readFileSync, writeFileSync } from 'node:fs';

const here = new URL('./', import.meta.url);
const readText = (name) => readFileSync(new URL(name, here), 'utf8');

const code = readText('automation-code.mjs');
let state = null;
try { state = JSON.parse(readText('state.json')); } catch { state = null; }

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const fn = new AsyncFunction('state', 'now', 'fetch', code);
const result = await fn(state, Date.now(), fetch);

if (result && result.state) {
  writeFileSync(new URL('state.json', here), JSON.stringify(result.state), 'utf8');
}
if (result && Array.isArray(result.notes) && result.notes.length) {
  for (const note of result.notes) console.warn('[warn] ' + note);
}
const prompt = result && result.send && result.send.prompt;
if (!prompt) {
  console.log('No message this run (silent).');
  process.exit(0);
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const changes = (result && result.send && Array.isArray(result.send.changes) ? result.send.changes : [])
  .filter((s) => typeof s === 'string' && s.trim());

// caption = only the change bullets, nothing else
const captionLines = [];
if (changes.length) {
  let used = 0;
  let shown = 0;
  for (const ch of changes) {
    const text = ch.length > 220 ? ch.slice(0, 219) + '…' : ch;
    const line = '• ' + esc(text);
    if (shown > 0 && used + line.length + 1 > 1000) {
      captionLines.push('• …and ' + (changes.length - shown) + ' more');
      break;
    }
    captionLines.push(line);
    used += line.length + 1;
    shown++;
  }
} else {
  captionLines.push('Update');
}
const caption = captionLines.join('\n').slice(0, 1000);

function stripModelNumbers(text) {
  // only inside table rows: drop the part-number that follows the speed, keep prose and Config (· CL..) intact
  return text.split('\n').map((line) =>
    line.startsWith('|') ? line.replace(/(\d+ MHz) (?!·)[^|]*?(?= \|)/g, '$1') : line
  ).join('\n');
}
const mdText = stripModelNumbers(prompt);

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;
if (!token || !chatId) {
  console.log(mdText);
  console.log('\n[caption preview]\n' + caption.replace(/<[^>]+>/g, ''));
  console.log('\n[no TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID set — printed instead of sending]');
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
const fd = new FormData();
fd.append('chat_id', chatId);
fd.append('document', new Blob([mdText], { type: 'text/markdown' }), 'watch-' + stamp + '.md');
fd.append('caption', caption);
fd.append('parse_mode', 'HTML');
const resp = await fetch('https://api.telegram.org/bot' + token + '/sendDocument', { method: 'POST', body: fd });
const body = await resp.text();
if (!resp.ok) throw new Error('Telegram sendDocument failed: HTTP ' + resp.status + ' ' + body.slice(0, 300));
console.log('Telegram message sent: ' + body.slice(0, 200));
