'use strict';
const fs = require('fs');
const { Doc, wrap, two } = require('./escpos');

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  return m ? m[3] + '-' + MON[Number(m[2]) - 1] + '-' + m[1] : String(s || '');
}
function fTime(stamp) {
  const m = /(\d{2}):(\d{2})/.exec(String(stamp || '').slice(11));
  if (!m) return '';
  let h = Number(m[1]); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  return ('0' + h).slice(-2) + ':' + m[2] + ' ' + ap;
}
function money(n) { return (Number(n) || 0).toFixed(2); }
function maskPhone(p) {
  const d = String(p || '').replace(/\D/g, '');
  return d.length === 10 ? d.slice(0, 2) + 'XXXXXX' + d.slice(8) : '';
}
function typeLabel(t) { return t === 'Takeaway' ? 'TAKEAWAY (PARCEL)' : t === 'Counter' ? 'COUNTER' : 'DINE-IN'; }

/* ---------- kitchen slip: table, order type, dish, quantity ---------- */
function kitchenSlip(p, w) {
  const d = new Doc(w);
  const table = p.table ? 'TABLE ' + p.table : (p.orderType === 'Takeaway' ? 'TAKEAWAY' : 'COUNTER');
  d.align('center').rule('=').big('KITCHEN ORDER', 2).rule('=');
  d.big(table, 3);
  d.big(typeLabel(p.orderType), 2);
  if (p.addOn) d.big('** ADD-ON ORDER **', 2);
  d.align('left').rule('-').line(fDate(p.date) + '   ' + (p.time || '')).rule('-');
  (p.items || []).forEach(function (it) {
    wrap(it.qty + ' x ' + it.name, w - 4).forEach(function (ln, i) {
      d.size(1, 2).bold(true).line((i ? '    ' : '') + ln);
    });
  });
  d.normal().rule('=').cut();
  return d;
}

/* ---------- Water / Call Waiter ---------- */
function requestSlip(p, w) {
  const d = new Doc(w);
  d.align('center').rule('=').big('SERVICE REQUEST', 2).rule('=');
  d.big('TABLE ' + p.table, 3);
  d.big(p.request === 'Water' ? 'WATER' : 'CALL WAITER', 3);
  d.normal().line(fDate(p.date) + '   ' + (p.time || '')).rule('=').cut();
  return d;
}

/* ---------- customer bill ---------- */
function billSlip(b, w, logoFile) {
  const d = new Doc(w), c = b.cafe || {};
  d.align('center');
  if (logoFile && fs.existsSync(logoFile)) { if (d.image(logoFile)) d.line(''); }
  d.rule('=').big((c.name || 'CAFE NIRVANA').toUpperCase(), 2);
  if (c.tagline) wrap(c.tagline, w).forEach(function (l) { d.line(l); });
  d.rule('=');
  wrap(c.address || '', w).forEach(function (l) { if (l) d.line(l); });
  if (c.phone) d.line('Phone: ' + c.phone);
  if (c.instagram) d.line('Instagram: ' + c.instagram);
  if (c.gst) d.line('GSTIN: ' + c.gst);
  if (c.fssai) d.line('FSSAI Lic. No: ' + c.fssai);
  if (b.reprint) d.bold(true).line('*** DUPLICATE COPY ***').bold(false);

  d.align('left').rule('-');
  const tl = b.table ? 'Table   : ' + b.table + ' (' + b.orderType + ')' : 'Order   : ' + b.orderType;
  d.line(two('Bill No : ' + b.billNo, 'Date: ' + fDate(b.printedAt), w));
  d.line(two(tl, 'Time: ' + fTime(b.printedAt), w));
  d.rule('-');

  const amtW = 10, rateW = 8, qtyW = 4, nameW = Math.max(10, w - amtW - rateW - qtyW);
  d.bold(true).line('ITEM'.padEnd(nameW) + 'QTY'.padStart(qtyW) + 'RATE'.padStart(rateW) + 'AMOUNT'.padStart(amtW)).bold(false).rule('-');

  let totalQty = 0;
  const orders = b.orders || [];
  orders.forEach(function (o, i) {
    const ph = maskPhone(o.phone);
    const head = 'Order ' + (i + 1) + ' - ' + (o.customer || 'Customer') + (ph ? ' (' + ph + ')' : '');
    wrap(head, w).forEach(function (l) { d.bold(true).line(l); });
    d.bold(false);
    (o.items || []).forEach(function (it) {
      totalQty += Number(it.qty) || 0;
      const ls = wrap(it.name, nameW);
      d.line(ls[0].padEnd(nameW) + String(it.qty).padStart(qtyW) + String(it.price).padStart(rateW) + money(it.price * it.qty).padStart(amtW));
      ls.slice(1).forEach(function (x) { d.line(x); });
    });
    if (i < orders.length - 1) d.line('');
  });

  d.rule('-').line('Total Items: ' + totalQty);
  d.line(two('Sub Total', money(b.subtotal), w));
  if (Number(b.charge) > 0) d.line(two('Takeaway Charge', money(b.charge), w));
  d.rule('=').bold(true).size(2, 2);
  d.line(two('GRAND TOTAL', 'Rs.' + money(b.total), Math.floor(w / 2)));
  d.normal().rule('=');
  d.line('Paid by : ' + (b.payment || ''));
  d.rule('-').align('center');
  if (c.reviewUrl) {
    d.line('Loved it? Scan to review us on Google').line('').qr(c.reviewUrl, 6).line('').rule('-');
  }
  d.bold(true);
  wrap(c.footer || 'Thank You for Your Order! VISIT AGAIN', w).forEach(function (l) { d.line(l); });
  d.bold(false);
  if (c.tip) wrap(c.tip, w).forEach(function (l) { d.line(l); });
  d.rule('=').cut();
  return d;
}

/* ---------- printer test ---------- */
function testSlip(name, w) {
  const d = new Doc(w);
  d.align('center').rule('=').big('PRINTER TEST', 2).line(name).line('Paper width: ' + w + ' characters').rule('=');
  d.align('left').line('1234567890'.repeat(5).slice(0, w)).line('If this line fits exactly, the width is right.');
  d.align('center').line('').bold(true).line('Cafe Nirvana print bridge is working').bold(false).rule('=').cut();
  return d;
}

module.exports = { kitchenSlip, requestSlip, billSlip, testSlip };