'use strict';
const fs = require('fs');
const path = require('path');
const { sendTcp, sendShared } = require('./escpos');
const T = require('./receipt-template');

const DIR = __dirname, argv = process.argv.slice(2);
function log(m) { console.log('[' + new Date().toLocaleTimeString('en-IN') + '] ' + m); }

let cfg;
try { cfg = JSON.parse(fs.readFileSync(path.join(DIR, 'printer-config.json'), 'utf8').replace(/^\uFEFF/, '')); }
catch (e) { console.error('Cannot read printer-config.json: ' + e.message); process.exit(1); }
const logoPath = path.join(DIR, cfg.logo || 'assets/logo-print.png');

/* ---------- sending ---------- */
function targetOf(job) { return job.printer === 'COUNTER' ? 'counter' : 'kitchen'; }
function send(target, buf) {
  const p = cfg[target];
  return target === 'kitchen'
    ? sendTcp(p.ip, p.port || 9100, buf)
    : sendShared(p.computer || 'localhost', p.shareName, buf);
}
function buildBuffer(job) {
  const w = (cfg[targetOf(job)] || {}).width || 48;
  if (job.type === 'KITCHEN') return T.kitchenSlip(job.payload, w).toBuffer();
  if (job.type === 'REQUEST') return T.requestSlip(job.payload, w).toBuffer();
  if (job.type === 'BILL') return T.billSlip(job.payload, w, logoPath).toBuffer();
  throw new Error('Unknown job type ' + job.type);
}

/* ---------- talking to the Google Sheet ---------- */
async function api(action, extra) {
  const res = await fetch(cfg.apiUrl, {
    method: 'POST', redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(Object.assign({ action: action, key: cfg.bridgeKey }, extra || {})),
    signal: AbortSignal.timeout(20000)
  });
  const j = await res.json();
  if (!j.ok) throw new Error(j.error || 'API error');
  return j.data;
}
async function markDone(id, ok) {
  try { await api('bridgeDone', { id: id, ok: ok }); return true; }
  catch (e) { log('Could not update the Sheet yet: ' + e.message); return false; }
}

/* ---------- never print the same job twice ---------- */
const PRINTED_FILE = path.join(DIR, 'printed-jobs.json');
let printed = new Set();
try { printed = new Set(JSON.parse(fs.readFileSync(PRINTED_FILE, 'utf8'))); } catch (e) { /* first run */ }
function remember(id) {
  printed.add(id);
  const arr = Array.from(printed).slice(-500); printed = new Set(arr);
  try { fs.writeFileSync(PRINTED_FILE, JSON.stringify(arr)); } catch (e) { /* ignore */ }
}

const attempts = {};
async function handle(job) {
  if (!printed.has(job.id)) {
    let buf;
    try { buf = buildBuffer(job); }
    catch (e) { log('Bad job ' + job.id + ': ' + e.message); return markDone(job.id, false); }
    try {
      await send(targetOf(job), buf);
      remember(job.id); delete attempts[job.id];
      log('Printed ' + job.type + ' on the ' + targetOf(job) + ' printer');
    } catch (e) {
      attempts[job.id] = (attempts[job.id] || 0) + 1;
      log('Print problem (try ' + attempts[job.id] + '): ' + e.message);
      if (attempts[job.id] >= (cfg.maxRetries || 40)) { delete attempts[job.id]; return markDone(job.id, false); }
      return false;
    }
  }
  return markDone(job.id, true);
}

/* ---------- pause / resume switch (fails open) ---------- */
let lic = { at: 0, ok: true };
async function licenseOk() {
  if (!cfg.licenseUrl || String(cfg.licenseUrl).indexOf('PASTE') >= 0) return true;
  if (Date.now() - lic.at < 300000) return lic.ok;
  try {
    const r = await fetch(cfg.licenseUrl + '?client=' + encodeURIComponent(cfg.clientId || ''), { signal: AbortSignal.timeout(15000) });
    const j = await r.json();
    lic = { at: Date.now(), ok: j.status !== 'SUSPENDED' };
    if (!lic.ok) log('Service is paused. Printing is stopped. Please contact your developer.');
  } catch (e) { lic = { at: Date.now() - 240000, ok: true }; }
  return lic.ok;
}

/* ---------- main loop ---------- */
let lastRev = null, busy = false;
async function tick() {
  if (busy) return; busy = true;
  try {
    if (!(await licenseOk())) return;
    const r = await api('bridgePull', lastRev === null ? {} : { rev: lastRev });
    if (!r.changed) return;
    let allDone = true;
    for (const job of r.jobs) { if (!(await handle(job))) allDone = false; }
    if (allDone) lastRev = r.rev;
  } catch (e) { log('Waiting: ' + e.message); }
  finally { busy = false; }
}

function start() {
  if (/PASTE/.test(cfg.apiUrl || '') || /PASTE/.test(cfg.bridgeKey || '')) {
    console.error('Please put the web app URL and the bridge key into printer-config.json first.');
    process.exit(1);
  }
  log('Cafe Nirvana print bridge started. Checking every ' + (cfg.pollSeconds || 4) + ' seconds. Keep this window open.');
  tick(); setInterval(tick, (cfg.pollSeconds || 4) * 1000);
}

/* ---------- test commands ---------- */
async function runTest() {
  for (const t of ['kitchen', 'counter']) {
    try { await send(t, T.testSlip(t.toUpperCase() + ' PRINTER', cfg[t].width || 48).toBuffer()); log('OK: test slip sent to the ' + t + ' printer'); }
    catch (e) { log('FAILED on the ' + t + ' printer: ' + e.message); }
  }
}
async function runSample() {
  const cafe = { name: 'Cafe Nirvana', tagline: 'Enjoy the Taste, Every Bite', address: 'Add the full cafe address here',
    phone: '9356300657', instagram: '@cafenirvana_mh25', gst: '', fssai: '', footer: 'Thank You for Your Order! VISIT AGAIN',
    tip: 'Tip: Rs 10 extra for Takeaway', reviewUrl: 'https://maps.app.goo.gl/aHfLwnsBf1nqjwYe6' };
  const jobs = [
    { type: 'KITCHEN', printer: 'KITCHEN', payload: { table: '5', orderType: 'Takeaway', addOn: true, date: '2026-12-07', time: '07:42 PM',
      items: [{ name: 'Cheese Maggie', qty: 2 }, { name: 'Veg Margarita', qty: 1 }] } },
    { type: 'REQUEST', printer: 'KITCHEN', payload: { table: '5', request: 'Water', date: '2026-12-07', time: '07:45 PM' } },
    { type: 'BILL', printer: 'COUNTER', payload: { reprint: false, billNo: 'N-000125', table: '5', orderType: 'Dine-in',
      printedAt: '2026-12-07 19:58:00', payment: 'UPI', subtotal: 318, charge: 0, total: 318, cafe: cafe,
      orders: [
        { orderNo: 1, customer: 'Rahul', phone: '9876543210', items: [{ name: 'Veg Margarita', qty: 1, price: 149 }, { name: 'Cheese Maggie', qty: 2, price: 50 }] },
        { orderNo: 2, customer: 'Amit', phone: '9765432145', items: [{ name: 'Mango Milkshake', qty: 1, price: 69 }] }] } }
  ];
  for (const j of jobs) {
    try { await send(targetOf(j), buildBuffer(j)); log('OK: sample ' + j.type + ' sent'); }
    catch (e) { log('FAILED sample ' + j.type + ': ' + e.message); }
  }
}

process.on('uncaughtException', function (e) { log('Unexpected problem: ' + e.message); });
if (argv.indexOf('--test') >= 0) runTest();
else if (argv.indexOf('--sample') >= 0) runSample();
else start();