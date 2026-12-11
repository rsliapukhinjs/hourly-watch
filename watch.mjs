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
const prompt = result && result.send && result.send.prompt;
if (!prompt) {
  console.log('No message this run (silent).');
  process.exit(0);
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const timeM = prompt.match(/(\d{2}\.\d{2}, \d{2}:\d{2})/);
const ramMin = prompt.match(/Minimum: \*\*([^*]+)\*\* — ([^\n]+)/);
const dealsLine = prompt.match(/\*\*Deals \(SSD\/PSU\/Case\/Monitor\)\*\* — ([^\n]+)/);
const biggest = prompt.match(/Biggest discount: \*\*([^*]+)\*\* — ([^\n]+)/);

const captionLines = [];
captionLines.push('<b>Hourly watch</b>' + (timeM ? ' ' + esc(timeM[1]) : ''));
if (ramMin) captionLines.push('RAM min: <b>' + esc(ramMin[1]) + '</b> — ' + esc(stripModelNumbers(ramMin[2])));
if (dealsLine) captionLines.push(esc(dealsLine[1].replace(/\*\*/g, '')));
if (biggest) captionLines.push('Biggest discount: <b>' + esc(biggest[1]) + '</b> — ' + esc(stripModelNumbers(biggest[2])));
captionLines.push('Full tables attached.');
const caption = captionLines.join('\n').slice(0, 1000);

function stripModelNumbers(text) {
  return text.replace(/(\d+ MHz) [^|]*?(?= \|| \()/g, '$1');
}
const mdText = stripModelNumbers(prompt);

const token = process.env.TELEGRAM_BOT_TOKEN;
const chatId = process.env.TELEGRAM_CHAT_ID;
if (!token || !chatId) {
  console.log(mdText);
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
