'use strict';
/* Low-level thermal printer commands (ESC/POS) and the two ways of sending them. */
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { exec } = require('child_process');

const ESC = 0x1b, GS = 0x1d, LF = 0x0a;

function clean(text) {
  return String(text == null ? '' : text)
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-').replace(/\u20B9/g, 'Rs ')
    .replace(/[^\x20-\x7E]/g, '?');
}

function wrap(text, n) {
  const words = clean(text).split(/\s+/).filter(Boolean), out = [];
  let cur = '';
  words.forEach(function (w) {
    while (w.length > n) { if (cur) { out.push(cur); cur = ''; } out.push(w.slice(0, n)); w = w.slice(n); }
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= n) cur += ' ' + w;
    else { out.push(cur); cur = w; }
  });
  if (cur) out.push(cur);
  return out.length ? out : [''];
}

function two(l, r, w) {
  l = clean(l); r = clean(r);
  const gap = w - l.length - r.length;
  return gap >= 1 ? l + ' '.repeat(gap) + r : l.slice(0, Math.max(0, w - r.length - 1)) + ' ' + r;
}

class Doc {
  constructor(width) { this.width = width || 48; this.parts = [Buffer.from([ESC, 0x40])]; }
  raw(bytes) { this.parts.push(Buffer.from(bytes)); return this; }
  text(s) { this.parts.push(Buffer.from(clean(s), 'ascii')); return this; }
  line(s) { return this.text(s || '').raw([LF]); }
  align(a) { return this.raw([ESC, 0x61, a === 'center' ? 1 : a === 'right' ? 2 : 0]); }
  bold(on) { return this.raw([ESC, 0x45, on ? 1 : 0]); }
  size(w, h) { return this.raw([GS, 0x21, ((w - 1) << 4) | (h - 1)]); }
  normal() { return this.size(1, 1).bold(false); }
  feed(n) { return this.raw([ESC, 0x64, n]); }
  rule(ch) { return this.line((ch || '-').repeat(this.width)); }
  big(text, scale) {
    let s = scale || 2;
    while (s > 1 && clean(text).length * s > this.width) s--;
    return this.size(s, s).bold(true).line(text).normal();
  }
  qr(data, size) {
    const d = Buffer.from(clean(data), 'ascii'), len = d.length + 3;
    this.raw([GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00]);
    this.raw([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, size || 6]);
    this.raw([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31]);
    this.raw([GS, 0x28, 0x6b, len & 255, len >> 8, 0x31, 0x50, 0x30]);
    this.parts.push(d);
    this.raw([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30]);
    return this;
  }
  image(file) {
    try {
      const { PNG } = require('pngjs');
      const png = PNG.sync.read(fs.readFileSync(file));
      const maxW = this.width >= 48 ? 576 : 384;
      if (png.width > maxW || png.height > 400) return false;
      const bpr = Math.ceil(png.width / 8), data = Buffer.alloc(bpr * png.height);
      for (let y = 0; y < png.height; y++) {
        for (let x = 0; x < png.width; x++) {
          const i = (y * png.width + x) * 4, a = png.data[i + 3] / 255;
          const lum = (0.299 * png.data[i] + 0.587 * png.data[i + 1] + 0.114 * png.data[i + 2]) * a + 255 * (1 - a);
          if (lum < 128) data[y * bpr + (x >> 3)] |= 0x80 >> (x & 7);
        }
      }
      this.raw([GS, 0x76, 0x30, 0, bpr & 255, bpr >> 8, png.height & 255, png.height >> 8]);
      this.parts.push(data);
      return true;
    } catch (e) { return false; }
  }
  cut() { return this.feed(3).raw([GS, 0x56, 0x42, 0x03]); }
  toBuffer() { return Buffer.concat(this.parts); }
}

/* Kitchen printer: sent over the network (Ethernet), port 9100 */
function sendTcp(ip, port, buf) {
  return new Promise(function (resolve, reject) {
    const s = net.createConnection({ host: ip, port: port });
    let done = false;
    function finish(err) { if (done) return; done = true; s.destroy(); if (err) reject(err); else resolve(); }
    s.setTimeout(8000, function () { finish(new Error('Printer ' + ip + ' did not answer (timeout)')); });
    s.on('error', function (e) { finish(new Error('Cannot reach printer ' + ip + ': ' + e.message)); });
    s.on('connect', function () {
      s.write(buf, function (err) { if (err) finish(err); else setTimeout(function () { finish(); }, 400); });
    });
  });
}

/* Counter printer: USB printer shared in Windows (for example \\localhost\THERMAL) */
function sendShared(computer, share, buf) {
  return new Promise(function (resolve, reject) {
    if (!/^[\w. -]+$/.test(share || '') || !/^[\w.-]+$/.test(computer || '')) {
      return reject(new Error('Bad printer share name in printer-config.json'));
    }
    const file = path.join(os.tmpdir(), 'nirvana-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.bin');
    fs.writeFileSync(file, buf);
    exec('copy /b "' + file + '" "\\\\' + computer + '\\' + share + '"', { windowsHide: true, timeout: 20000 },
      function (err, stdout, stderr) {
        fs.unlink(file, function () {});
        if (err) reject(new Error('USB printer "' + share + '" failed. Is it shared and switched on? ' + String(stderr || err.message).trim()));
        else resolve();
      });
  });
}

module.exports = { Doc, clean, wrap, two, sendTcp, sendShared };