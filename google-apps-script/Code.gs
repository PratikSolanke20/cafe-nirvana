/* ==========================================================
   CAFE NIRVANA - Code.gs - PART 1 of 3
   Lives in the CLIENT's Google Sheet > Extensions > Apps Script
   ========================================================== */
const TZ = 'Asia/Kolkata';
const PAY = ['Cash', 'UPI', 'Zomato', 'Swiggy', 'Uber Eats'];
const TYPES = ['Dine-in', 'Takeaway', 'Counter'];

const SHEETS = {
  Products:   { color: '#F59E0B', cols: ['ProductID','Category','Name','Price','Available','Sort'] },
  Tables:     { color: '#0D9488', cols: ['TableNo','Status','UpdatedAt'] },
  Bills:      { color: '#7C3AED', cols: ['BillNo','Table','OrderType','Source','Date','OpenedAt','ClosedAt','Subtotal','TakeawayCharge','Total','PaymentMethod','Status','Customers'] },
  Orders:     { color: '#2563EB', cols: ['OrderID','OrderNo','BillNo','Table','OrderType','Source','Date','Time','CustomerName','Phone','Items','ItemsText','Qty','Subtotal','TakeawayCharge','Total','CreatedAt'] },
  PrintQueue: { color: '#6B7280', cols: ['JobID','Type','Printer','Payload','Status','CreatedAt','PrintedAt'] },
  Requests:   { color: '#DB2777', cols: ['RequestID','Table','Type','Date','Time','Status'] },
  Expenses:   { color: '#DC2626', cols: ['ExpenseID','Date','Item','Cost','Note','CreatedAt'] },
  Settings:   { color: '#1F2937', cols: ['Key','Value','Help'] }
};

const DEFAULTS = [
  ['cafeName', 'Cafe Nirvana', 'Cafe name on bill and menu'],
  ['tagline', 'Enjoy the Taste, Every Bite', 'Line under the cafe name'],
  ['address', 'Cafe Nirvana (add full address here)', 'Printed on the bill'],
  ['phone', '9356300657', 'Contact number on the bill'],
  ['instagram', '@cafenirvana_mh25', 'Instagram handle on the bill'],
  ['takeawayCharge', '10', 'Rupees added to each takeaway order'],
  ['cafeLat', '18.163751', 'Cafe latitude (GPS check)'],
  ['cafeLng', '76.053332', 'Cafe longitude (GPS check)'],
  ['radiusM', '100', 'Allowed distance in metres'],
  ['gstNo', '', 'GST number. Leave blank if none'],
  ['fssaiNo', '', 'FSSAI licence number. Leave blank if none'],
  ['billPrefix', 'N', 'Letter before the bill number'],
  ['reviewUrl', 'https://maps.app.goo.gl/aHfLwnsBf1nqjwYe6', 'Google Maps review link'],
  ['footer', 'Thank You for Your Order! VISIT AGAIN', 'Last line on the bill'],
  ['tipLine', 'Tip: Rs 10 extra for Takeaway', 'Note printed on the bill'],
  ['sessionHours', '12', 'Admin stays logged in for this many hours']
];

const MENU = [
  ['Pizza', [['Veg Margarita',149],['Double Cheese',159],['Corn Cheese',159],['Simple Veg',159],['Mexican',199],['Classic',199],['Schezwan',199],['Chocolate',189],['Carnival',199],['Jamaican',199],['Farmhouse',199],['Mushroom Chilli',189],['Cream Cheese',189],['Veg Spicy Fusion',189],['Veg Feradise',199],['Paneer Deluxe Veg',219],['Tikka Paneer',219],['Fiery Paneer',219],['Tandoori Paneer',219],['Peri-Peri',219],['Butter Garlic Paneer',229],['Butter Garlic',219],['Mushroom',229],['Chief Special',229],['Special Doubleseat',269],['Regular Doubleseat',249],['Jamaican Paneer',229]]],
  ['Double Topping Pizza', [['Tomato & Corn',179],['Jalapeno & Black Olives',179],['Onion & Capsicum',179],['Mushroom & Red Paprika',179]]],
  ['Single Topping Pizza', [['Onion / Capsicum / Tomato / Corn',149]]],
  ['Pizza Upgrades', [['Cheese Burst',50],['Extra Cheese',30],['Choice Topping',30],['Dip',20]]],
  ['Veg Burgers', [['Aloo Patty Burger',0],['Veg Supreme Burger',59],['Veg Cheese Burger',75],['Schezwan Burger',59],['Mexican Burger',59],['Mexican Cheese Burger',69],['Cheese Grilled Burger',89],['Paneer Cheese Burger',109],['Maharaja Burger',109]]],
  ['Non-Veg Burgers', [['Classic Chicken Burger',89],['Schezwan Chicken Burger',89],['Peri-Peri Chicken Burger',119],['Mexican Chicken Burger',119]]],
  ['Maggie', [['Plain Maggie',40],['Cheese Maggie',50],['Spicy Maggie',50],['Omlet Maggie',60]]],
  ['Sandwich', [['Veg Cheese Grilled',69],['Corn Cheese',69],['Corn Mushroom Cheese',79],['Chocolate Sandwich',69],['Mayo Spicy Grilled',69],['Paneer Grilled',79],['Schezwan Grilled',69],['Grilled Cheese Paneer & Corn',85],['Special Sandwich',99]]],
  ['Pastas', [['White Pasta',99],['Red Pasta',99],['Pesto Pasta',99],['Mix Pasta',99]]],
  ['Fries', [['Salted Fries',69],['Peri Peri Fries',79],["Cadd'B",70]]],
  ['Milkshakes', [['Mango Milkshake',69],['Strawberry Milkshake',69],['Black Currant Milkshake',69],['KitKat Milkshake',0],['Oreo Milkshake',0],['Chocolate Milkshake',0]]],
  ['Ice Cream', [['Butter Scotch',49],['Chocolate',49],['Vanilla',49]]],
  ['Coolers', [['Thick Cold Coffee',49],['Thick Cold Coffee With Crush',59],['Cold Coffee With Ice Cream',79],["Nirvana's Special Cold Coffee",69]]],
  ['Mastani', [['Mango Mastani',89],['Chocolate Mastani',89],['Strawberry Mastani',89],['Pineapple Mastani',89]]],
  ['Egg Items', [['Single Omelette',49],['Double Omelette',60],['Double Egg Bhurji',60]]],
  ['Water Bottle', [['Water Bottle 500 ml',10],['Water Bottle 1000 ml',20]]]
];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Cafe Nirvana')
    .addItem('1. Set up database', 'setupDatabase')
    .addItem('2. Set admin login', 'setAdminLogin')
    .addItem('3. Show print bridge key', 'showBridgeKey')
    .addToUi();
}

function setupDatabase() {
  const ss = SpreadsheetApp.getActive(), t = now_();
  const textCols = /(Date|Time|At|Phone|No|ID|Table|Items|Payload|Value)$|^Key$/;
  Object.keys(SHEETS).forEach(function (name) {
    const def = SHEETS[name], n = def.cols.length;
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    sh.getRange(1, 1, 1, n).setValues([def.cols]).setBackground(def.color)
      .setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center');
    sh.setFrozenRows(1); sh.setTabColor(def.color);
    sh.setColumnWidths(1, n, 135);
    def.cols.forEach(function (c, i) {
      if (textCols.test(c)) sh.getRange(2, i + 1, sh.getMaxRows() - 1, 1).setNumberFormat('@');
    });
    if (sh.getBandings().length === 0) {
      sh.getRange(2, 1, sh.getMaxRows() - 1, n).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, false, false);
    }
  });
  const junk = ss.getSheetByName('Sheet1');
  if (junk && junk.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(junk);

  // Settings
  const have = {}; rows_('Settings').forEach(function (r) { have[r.Key] = 1; });
  const add = DEFAULTS.filter(function (d) { return !have[d[0]]; });
  if (!have.bridgeKey) add.push(['bridgeKey', Utilities.getUuid().replace(/-/g, ''), 'Secret key for the print bridge. Do not share']);
  if (add.length) sheet_('Settings').getRange(sheet_('Settings').getLastRow() + 1, 1, add.length, 3).setValues(add);

  // Products
  if (rows_('Products').length === 0) {
    const out = []; let k = 0;
    MENU.forEach(function (cat) {
      cat[1].forEach(function (it) {
        k++; out.push(['P' + ('000' + k).slice(-3), cat[0], it[0], it[1], it[1] > 0, k]);
      });
    });
    const p = sheet_('Products');
    p.getRange(2, 1, out.length, 6).setValues(out);
    p.getRange(2, 5, out.length, 1).insertCheckboxes();
  }
  // Tables 1..20
  if (rows_('Tables').length === 0) {
    const tb = []; for (let i = 1; i <= 20; i++) tb.push([i, 'Available', t.stamp]);
    sheet_('Tables').getRange(2, 1, 20, 3).setValues(tb);
  }
  // Colours for status cells
  const G = ['#BBF7D0', '#166534'], R = ['#FECACA', '#991B1B'], B = ['#BFDBFE', '#1E3A8A'],
        O = ['#FED7AA', '#9A3412'], P = ['#E9D5FF', '#6B21A8'], Y = ['#FEF08A', '#854D0E'], X = ['#E5E7EB', '#374151'];
  rules_('Tables', [[2, [['Available', G], ['Occupied', R]]]]);
  rules_('Bills', [[3, [['Dine-in', B], ['Takeaway', O], ['Counter', P]]], [12, [['Open', Y], ['Closed', G], ['Cancelled', X]]]]);
  rules_('Orders', [[5, [['Dine-in', B], ['Takeaway', O], ['Counter', P]]]]);
  rules_('PrintQueue', [[5, [['PENDING', Y], ['PRINTED', G], ['FAILED', R]]]]);
  ss.toast('Database is ready. Next: Cafe Nirvana > 2. Set admin login', 'Cafe Nirvana', 8);
}

function rules_(name, specs) {
  const sh = sheet_(name), out = [];
  specs.forEach(function (sp) {
    const rng = sh.getRange(2, sp[0], sh.getMaxRows() - 1, 1);
    sp[1].forEach(function (r) {
      out.push(SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo(r[0])
        .setBackground(r[1][0]).setFontColor(r[1][1]).setRanges([rng]).build());
    });
  });
  sh.setConditionalFormatRules(out);
}

function setAdminLogin() {
  const ui = SpreadsheetApp.getUi();
  const a = ui.prompt('Admin login', 'Type the admin ID:', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  const b = ui.prompt('Admin login', 'Type the admin PASSWORD (at least 6 characters):', ui.ButtonSet.OK_CANCEL);
  if (b.getSelectedButton() !== ui.Button.OK) return;
  const id = a.getResponseText().trim(), pw = b.getResponseText();
  if (!id || pw.length < 6) { ui.alert('The ID is needed and the password must have at least 6 characters.'); return; }
  const salt = Utilities.getUuid();
  setSetting_('adminId', id); setSetting_('adminSalt', salt); setSetting_('adminHash', hash_(salt, pw));
  ui.alert('Done. The admin login is saved.');
}

function showBridgeKey() {
  SpreadsheetApp.getUi().alert('Print bridge key:\n\n' + settings_().bridgeKey + '\n\nPut it in printer-config.json. Do not share it.');
}










/* ==========================================================
   PART 2 of 3 - helpers, router, login, customer actions
   ========================================================== */
function sheet_(n) { return SpreadsheetApp.getActive().getSheetByName(n); }
function now_() {
  const d = new Date();
  return { date: Utilities.formatDate(d, TZ, 'yyyy-MM-dd'), time: Utilities.formatDate(d, TZ, 'hh:mm a'),
           stamp: Utilities.formatDate(d, TZ, 'yyyy-MM-dd HH:mm:ss'), ms: d.getTime() };
}
function num_(v, d) { const n = Number(v); return (String(v) !== '' && isFinite(n)) ? n : (d || 0); }
function isTrue_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function withLock_(fn) {
  const l = LockService.getScriptLock(); l.waitLock(25000);
  try { return fn(); } finally { l.releaseLock(); }
}
function bump_(k) {
  const p = PropertiesService.getScriptProperties(), v = (Number(p.getProperty(k)) || 0) + 1;
  p.setProperty(k, String(v)); return v;
}
function rev_(k) { return Number(PropertiesService.getScriptProperties().getProperty(k)) || 0; }

function block_(name, start, count) {
  const cols = SHEETS[name].cols; if (count < 1) return [];
  return sheet_(name).getRange(start, 1, count, cols.length).getValues().map(function (v, i) {
    const o = { _row: start + i }; cols.forEach(function (c, j) { o[c] = v[j]; }); return o;
  });
}
function rows_(name) { const n = sheet_(name).getLastRow(); return n < 2 ? [] : block_(name, 2, n - 1); }
function tail_(name, k) {
  const n = sheet_(name).getLastRow(); if (n < 2) return [];
  const s = Math.max(2, n - k + 1); return block_(name, s, n - s + 1);
}
function add_(name, obj) {
  sheet_(name).appendRow(SHEETS[name].cols.map(function (c) { return obj[c] === undefined ? '' : obj[c]; }));
}
function patch_(name, row, p) {
  const cols = SHEETS[name].cols, rg = sheet_(name).getRange(row, 1, 1, cols.length), v = rg.getValues()[0];
  Object.keys(p).forEach(function (k) { const j = cols.indexOf(k); if (j >= 0) v[j] = p[k]; });
  rg.setValues([v]);
}
function findRows_(name, key, val) {
  const sh = sheet_(name), n = sh.getLastRow(); if (n < 2) return [];
  const c = SHEETS[name].cols.indexOf(key) + 1;
  return sh.getRange(2, c, n - 1, 1).createTextFinder(String(val)).matchEntireCell(true).findAll()
    .map(function (x) { return x.getRow(); });
}
function findRow_(name, key, val) { const r = findRows_(name, key, val); return r.length ? r[0] : 0; }
function one_(name, row) { return block_(name, row, 1)[0]; }

function settings_() {
  const c = CacheService.getScriptCache(), hit = c.get('settings');
  if (hit) return JSON.parse(hit);
  const s = {}; rows_('Settings').forEach(function (r) { s[r.Key] = String(r.Value); });
  c.put('settings', JSON.stringify(s), 300); return s;
}
function setSetting_(k, v) {
  const r = findRow_('Settings', 'Key', k);
  if (r) patch_('Settings', r, { Value: v }); else add_('Settings', { Key: k, Value: v, Help: '' });
  CacheService.getScriptCache().remove('settings');
}
function hash_(salt, pw) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + pw)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

/* ---------- router ---------- */
function doGet() { return json_({ ok: true, app: 'Cafe Nirvana API' }); }

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents), a = req.action;
    let out;
    if (PUBLIC_API[a]) out = PUBLIC_API[a](req);
    else if (ADMIN_API[a]) { requireSession_(req.token); out = ADMIN_API[a](req); }
    else if (BRIDGE_API[a]) { requireBridge_(req.key); out = BRIDGE_API[a](req); }
    else throw new Error('Unknown action.');
    return json_({ ok: true, data: out });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

const PUBLIC_API = { ping: ping_, login: login_, getMenu: getMenu_, tableInfo: tableInfo_, placeOrder: placeOrder_, requestService: requestService_ };
const ADMIN_API = { logout: logout_, poll: poll_, getData: getData_, saveProduct: saveProduct_, deleteProduct: deleteProduct_,
  saveTable: saveTable_, deleteTable: deleteTable_, saveExpense: saveExpense_, deleteExpense: deleteExpense_,
  staffOrder: staffOrder_, removeItem: removeItem_, printBill: printBill_, reprintBill: reprintBill_,
  getSettings: getSettings_, saveSettings: saveSettings_ };
const BRIDGE_API = { bridgePull: bridgePull_, bridgeDone: bridgeDone_ };

/* ---------- login and sessions ---------- */
function ping_() { return { time: now_().stamp }; }

function login_(r) {
  const cache = CacheService.getScriptCache(), s = settings_();
  if (!s.adminHash) throw new Error('Admin login is not set up yet.');
  if (Number(cache.get('fails') || 0) >= 5) throw new Error('Too many wrong tries. Please wait 10 minutes.');
  const ok = String(r.id || '').trim() === s.adminId && hash_(s.adminSalt, String(r.password || '')) === s.adminHash;
  if (!ok) { cache.put('fails', String(Number(cache.get('fails') || 0) + 1), 600); throw new Error('Wrong ID or password.'); }
  cache.remove('fails');
  const props = PropertiesService.getScriptProperties(), all = props.getProperties();
  Object.keys(all).forEach(function (k) { if (k.indexOf('sess_') === 0 && Number(all[k]) < Date.now()) props.deleteProperty(k); });
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  const exp = Date.now() + num_(s.sessionHours, 12) * 3600000;
  props.setProperty('sess_' + token, String(exp));
  return { token: token, expires: exp };
}
function requireSession_(t) {
  if (!t) throw new Error('AUTH');
  const c = CacheService.getScriptCache();
  if (c.get('s_' + t)) return;
  const e = Number(PropertiesService.getScriptProperties().getProperty('sess_' + t));
  if (!e || e < Date.now()) throw new Error('AUTH');
  c.put('s_' + t, '1', 1800);
}
function logout_(r) {
  PropertiesService.getScriptProperties().deleteProperty('sess_' + r.token);
  CacheService.getScriptCache().remove('s_' + r.token); return true;
}
function requireBridge_(k) { if (!k || k !== settings_().bridgeKey) throw new Error('Wrong bridge key.'); }

/* ---------- customer side ---------- */
function getMenu_() {
  const c = CacheService.getScriptCache(), hit = c.get('menu'); if (hit) return JSON.parse(hit);
  const s = settings_(), cats = [], idx = {};
  rows_('Products').filter(function (p) { return isTrue_(p.Available); })
    .sort(function (a, b) { return num_(a.Sort) - num_(b.Sort); })
    .forEach(function (p) {
      if (!(p.Category in idx)) { idx[p.Category] = cats.length; cats.push({ name: p.Category, items: [] }); }
      cats[idx[p.Category]].items.push({ id: p.ProductID, name: p.Name, price: num_(p.Price) });
    });
  const out = { cafe: { name: s.cafeName, tagline: s.tagline, takeawayCharge: num_(s.takeawayCharge, 10),
    lat: num_(s.cafeLat), lng: num_(s.cafeLng), radius: num_(s.radiusM, 100), reviewUrl: s.reviewUrl,
    phone: s.phone, instagram: s.instagram }, categories: cats };
  c.put('menu', JSON.stringify(out), 300); return out;
}

function tableInfo_(r) {
  const table = String(r.table || '').trim(), row = findRow_('Tables', 'TableNo', table);
  if (!row) return { valid: false };
  const hasOrder = tail_('Bills', 600).some(function (b) { return b.Status === 'Open' && String(b.Table) === table; });
  return { valid: true, status: one_('Tables', row).Status, hasOrder: hasOrder };
}

function dist_(a1, o1, a2, o2) {
  const R = 6371000, d = Math.PI / 180, x = (a2 - a1) * d, y = (o2 - o1) * d;
  const h = Math.pow(Math.sin(x / 2), 2) + Math.cos(a1 * d) * Math.cos(a2 * d) * Math.pow(Math.sin(y / 2), 2);
  return 2 * R * Math.asin(Math.sqrt(h));
}
function checkLocation_(r, s) {
  const lat = Number(r.lat), lng = Number(r.lng);
  if (!isFinite(lat) || !isFinite(lng) || (lat === 0 && lng === 0)) throw new Error('LOCATION: Please allow location access to place your order.');
  const max = num_(s.radiusM, 100), d = dist_(lat, lng, num_(s.cafeLat), num_(s.cafeLng));
  if (d > max) throw new Error('FAR: You are too far from the cafe (' + Math.round(d) + ' m away). Orders are accepted only within ' + max + ' m.');
}

function placeOrder_(r) {
  const s = settings_(), table = String(r.table || '').trim();
  if (!findRow_('Tables', 'TableNo', table)) throw new Error('This table QR is not valid. Please ask the staff.');
  const name = String(r.name || '').trim(), phone = String(r.phone || '').replace(/\D/g, '');
  if (name.length < 2) throw new Error('Please enter your name.');
  if (!/^[6-9]\d{9}$/.test(phone)) throw new Error('Please enter a valid 10-digit mobile number.');
  if (r.orderType !== 'Dine-in' && r.orderType !== 'Takeaway') throw new Error('Please choose Dine-in or Takeaway.');
  if (!r.clientId || String(r.clientId).length < 8) throw new Error('Something went wrong. Please try again.');
  checkLocation_(r, s);
  const b = buildItems_(r.items);
  return withLock_(function () {
    return createOrder_({ clientId: String(r.clientId), table: table, orderType: r.orderType, source: 'QR',
      name: name, phone: phone, lines: b.lines, subtotal: b.subtotal });
  });
}

function requestService_(r) {
  const table = String(r.table || '').trim(), type = r.type === 'Water' ? 'Water' : (r.type === 'Waiter' ? 'Waiter' : '');
  if (!type) throw new Error('Wrong request.');
  const info = tableInfo_({ table: table });
  if (!info.valid || !info.hasOrder) throw new Error('Please place an order first.');
  const c = CacheService.getScriptCache(), key = 'rq_' + table + type;
  if (c.get(key)) throw new Error('Your request is already sent. Please wait a moment.');
  c.put(key, '1', 120);
  const t = now_();
  withLock_(function () {
    add_('Requests', { RequestID: 'R' + t.ms, Table: table, Type: type, Date: t.date, Time: t.time, Status: 'Sent' });
    enqueue_('REQUEST', 'KITCHEN', { table: table, request: type, date: t.date, time: t.time });
  });
  return true;
}


















/* ==========================================================
   PART 3 of 3 - orders, bills, admin actions, print queue
   ========================================================== */
function buildItems_(items) {
  if (!Array.isArray(items) || !items.length) throw new Error('Please choose at least one dish.');
  const prods = {}; rows_('Products').forEach(function (p) { prods[p.ProductID] = p; });
  const lines = []; let sub = 0, count = 0;
  items.forEach(function (it) {
    const p = prods[it.id], q = Math.floor(Number(it.qty));
    if (!p || !isTrue_(p.Available)) throw new Error('Sorry, "' + (p ? p.Name : 'an item') + '" is not available now.');
    if (!(q >= 1 && q <= 50)) throw new Error('Wrong quantity.');
    const price = num_(p.Price);
    lines.push({ id: p.ProductID, name: p.Name, qty: q, price: price }); sub += price * q; count += q;
  });
  if (count > 100) throw new Error('Too many items in one order.');
  return { lines: lines, subtotal: sub };
}

function createOrder_(o) {
  const s = settings_(), t = now_();
  if (o.clientId) {
    const ex = findRow_('Orders', 'OrderID', o.clientId);
    if (ex) { const e = one_('Orders', ex);
      return { orderNo: e.OrderNo, billNo: e.BillNo, orderType: e.OrderType, table: String(e.Table), total: num_(e.Total), addOn: false, duplicate: true }; }
  }
  const table = String(o.table || '').trim();
  const charge = o.orderType === 'Takeaway' ? num_(s.takeawayCharge, 10) : 0;
  let billNo = '', addOn = false;
  if (o.orderType === 'Dine-in') {
    const open = tail_('Bills', 600).filter(function (b) {
      return b.Status === 'Open' && b.OrderType === 'Dine-in' && String(b.Table) === table; })[0];
    if (open) { billNo = open.BillNo; addOn = true; }
  }
  if (!billNo) {
    billNo = (s.billPrefix || 'N') + '-' + ('000000' + bump_('billSeq')).slice(-6);
    add_('Bills', { BillNo: billNo, Table: table, OrderType: o.orderType, Source: o.source, Date: t.date,
      OpenedAt: t.stamp, Subtotal: 0, TakeawayCharge: 0, Total: 0, Status: 'Open' });
  }
  const orderNo = bump_('orderSeq');
  add_('Orders', { OrderID: o.clientId || ('O' + t.ms), OrderNo: orderNo, BillNo: billNo, Table: table,
    OrderType: o.orderType, Source: o.source, Date: t.date, Time: t.time, CustomerName: o.name, Phone: o.phone || '',
    Items: JSON.stringify(o.lines),
    ItemsText: o.lines.map(function (l) { return l.qty + ' x ' + l.name; }).join(', '),
    Qty: o.lines.reduce(function (a, l) { return a + l.qty; }, 0),
    Subtotal: o.subtotal, TakeawayCharge: charge, Total: o.subtotal + charge, CreatedAt: t.stamp });
  recalcBill_(billNo);
  if (table) setTable_(table, 'Occupied');
  enqueue_('KITCHEN', 'KITCHEN', { table: table, orderType: o.orderType, addOn: addOn, orderNo: orderNo,
    date: t.date, time: t.time, items: o.lines.map(function (l) { return { name: l.name, qty: l.qty }; }) });
  let paid = false;
  if (o.paymentMethod && o.orderType !== 'Dine-in') paid = closeBill_(billNo, o.paymentMethod);
  bump_('rev');
  return { orderNo: orderNo, billNo: billNo, orderType: o.orderType, table: table, total: o.subtotal + charge,
           addOn: addOn, duplicate: false, paid: paid };
}

function recalcBill_(billNo) {
  SpreadsheetApp.flush();
  const row = findRow_('Bills', 'BillNo', billNo); if (!row) return;
  const os = findRows_('Orders', 'BillNo', billNo).map(function (r) { return one_('Orders', r); });
  const sub = os.reduce(function (a, o) { return a + num_(o.Subtotal); }, 0);
  const ch = os.reduce(function (a, o) { return a + num_(o.TakeawayCharge); }, 0);
  const names = []; os.forEach(function (o) { if (o.CustomerName && names.indexOf(o.CustomerName) < 0) names.push(o.CustomerName); });
  patch_('Bills', row, { Subtotal: sub, TakeawayCharge: ch, Total: sub + ch, Customers: names.join(', ') });
}

function setTable_(table, status) {
  const r = findRow_('Tables', 'TableNo', table);
  if (r) patch_('Tables', r, { Status: status, UpdatedAt: now_().stamp });
}
function refreshTable_(table) {
  SpreadsheetApp.flush();
  const open = tail_('Bills', 600).some(function (b) { return b.Status === 'Open' && String(b.Table) === String(table); });
  setTable_(table, open ? 'Occupied' : 'Available');
}

function billPayload_(b, reprint) {
  const s = settings_();
  const orders = findRows_('Orders', 'BillNo', b.BillNo).map(function (r) { return one_('Orders', r); })
    .sort(function (x, y) { return x.OrderNo - y.OrderNo; });
  return { reprint: !!reprint, billNo: b.BillNo, table: String(b.Table), orderType: b.OrderType,
    printedAt: b.ClosedAt || now_().stamp, payment: b.PaymentMethod,
    subtotal: num_(b.Subtotal), charge: num_(b.TakeawayCharge), total: num_(b.Total),
    cafe: { name: s.cafeName, tagline: s.tagline, address: s.address, phone: s.phone, instagram: s.instagram,
            gst: s.gstNo, fssai: s.fssaiNo, footer: s.footer, tip: s.tipLine, reviewUrl: s.reviewUrl },
    orders: orders.map(function (o) { return { orderNo: o.OrderNo, customer: o.CustomerName, phone: String(o.Phone),
      time: o.Time, orderType: o.OrderType, charge: num_(o.TakeawayCharge), items: JSON.parse(o.Items) }; }) };
}

function closeBill_(billNo, method) {
  if (PAY.indexOf(method) < 0) throw new Error('Please choose a payment method.');
  const row = findRow_('Bills', 'BillNo', billNo); if (!row) throw new Error('Bill not found.');
  const b = one_('Bills', row); if (b.Status !== 'Open') throw new Error('This bill is already closed.');
  const t = now_();
  patch_('Bills', row, { ClosedAt: t.stamp, PaymentMethod: method, Status: 'Closed' });
  b.ClosedAt = t.stamp; b.PaymentMethod = method; b.Status = 'Closed';
  enqueue_('BILL', 'COUNTER', billPayload_(b, false));
  if (String(b.Table)) refreshTable_(b.Table);
  bump_('rev'); return true;
}

/* ---------- print queue ---------- */
function enqueue_(type, printer, payload) {
  add_('PrintQueue', { JobID: 'J' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    Type: type, Printer: printer, Payload: JSON.stringify(payload), Status: 'PENDING', CreatedAt: now_().stamp });
  bump_('printRev');
}
function bridgePull_(r) {
  const rv = rev_('printRev');
  if (r.rev !== undefined && r.rev !== null && Number(r.rev) === rv) return { changed: false, rev: rv };
  const jobs = tail_('PrintQueue', 200).filter(function (j) { return j.Status === 'PENDING'; })
    .map(function (j) { return { id: j.JobID, type: j.Type, printer: j.Printer, payload: JSON.parse(j.Payload) }; });
  return { changed: true, rev: rv, jobs: jobs };
}
function bridgeDone_(r) {
  const row = findRow_('PrintQueue', 'JobID', r.id);
  if (row) patch_('PrintQueue', row, { Status: r.ok ? 'PRINTED' : 'FAILED', PrintedAt: now_().stamp });
  return true;
}

/* ---------- admin: data ---------- */
function poll_() { return { rev: rev_('rev') }; }

function rangeRows_(name, from, to) {
  const sh = sheet_(name), n = sh.getLastRow(); if (n < 2) return [];
  const dc = SHEETS[name].cols.indexOf('Date') + 1, d = sh.getRange(2, dc, n - 1, 1).getValues();
  let a = -1, b = -1;
  for (let i = 0; i < d.length; i++) { const v = String(d[i][0]); if (v >= from && v <= to) { if (a < 0) a = i; b = i; } }
  if (a < 0) return [];
  return block_(name, a + 2, b - a + 1).filter(function (x) { const v = String(x.Date); return v >= from && v <= to; });
}

function getData_(r) {
  const from = String(r.from), to = String(r.to || r.from);
  const bills = rangeRows_('Bills', from, to), orders = rangeRows_('Orders', from, to);
  const haveB = {}, haveO = {};
  bills.forEach(function (b) { haveB[b.BillNo] = 1; });
  orders.forEach(function (o) { haveO[o.OrderID] = 1; });
  tail_('Bills', 600).forEach(function (b) {
    if (b.Status === 'Open' && !haveB[b.BillNo]) {
      bills.push(b);
      findRows_('Orders', 'BillNo', b.BillNo).forEach(function (x) {
        const o = one_('Orders', x); if (!haveO[o.OrderID]) { orders.push(o); haveO[o.OrderID] = 1; } });
    }
  });
  return { rev: rev_('rev'), bills: bills, orders: orders,
    expenses: rows_('Expenses').filter(function (e) { return String(e.Date) >= from && String(e.Date) <= to; }),
    tables: rows_('Tables').sort(function (a, b) { return a.TableNo - b.TableNo; }),
    products: rows_('Products').sort(function (a, b) { return num_(a.Sort) - num_(b.Sort); }) };
}

/* ---------- admin: billing ---------- */
function staffOrder_(r) {
  if (TYPES.indexOf(r.orderType) < 0) throw new Error('Please choose the order type.');
  const table = String(r.table || '').trim();
  if (r.orderType === 'Dine-in' && !findRow_('Tables', 'TableNo', table)) throw new Error('Please choose a table.');
  if (table && !findRow_('Tables', 'TableNo', table)) throw new Error('This table does not exist.');
  const phone = String(r.phone || '').replace(/\D/g, '');
  if (phone && !/^[6-9]\d{9}$/.test(phone)) throw new Error('Phone number must have 10 digits.');
  const name = String(r.name || '').trim() || 'Walk-in Customer', b = buildItems_(r.items);
  if (r.paymentMethod && PAY.indexOf(r.paymentMethod) < 0) throw new Error('Please choose a payment method.');
  return withLock_(function () {
    return createOrder_({ clientId: r.clientId ? String(r.clientId) : '', table: table, orderType: r.orderType,
      source: 'Staff', name: name, phone: phone, lines: b.lines, subtotal: b.subtotal, paymentMethod: r.paymentMethod });
  });
}

function printBill_(r) { return withLock_(function () { return closeBill_(r.billNo, r.method); }); }

function reprintBill_(r) {
  const row = findRow_('Bills', 'BillNo', r.billNo); if (!row) throw new Error('Bill not found.');
  const b = one_('Bills', row); if (b.Status !== 'Closed') throw new Error('Only a printed bill can be reprinted.');
  withLock_(function () { enqueue_('BILL', 'COUNTER', billPayload_(b, true)); }); return true;
}

function removeItem_(r) {
  return withLock_(function () {
    const row = findRow_('Orders', 'OrderID', r.orderId); if (!row) throw new Error('Order not found.');
    const o = one_('Orders', row), brow = findRow_('Bills', 'BillNo', o.BillNo);
    if (!brow || one_('Bills', brow).Status !== 'Open') throw new Error('Only items on an open bill can be removed.');
    const lines = JSON.parse(o.Items).filter(function (l) { return l.id !== r.itemId; });
    if (!lines.length) sheet_('Orders').deleteRow(row);
    else {
      const sub = lines.reduce(function (a, l) { return a + l.price * l.qty; }, 0);
      patch_('Orders', row, { Items: JSON.stringify(lines),
        ItemsText: lines.map(function (l) { return l.qty + ' x ' + l.name; }).join(', '),
        Qty: lines.reduce(function (a, l) { return a + l.qty; }, 0), Subtotal: sub, Total: sub + num_(o.TakeawayCharge) });
    }
    recalcBill_(o.BillNo);
    if (!findRows_('Orders', 'BillNo', o.BillNo).length) {
      patch_('Bills', findRow_('Bills', 'BillNo', o.BillNo), { Status: 'Cancelled' });
      if (String(o.Table)) refreshTable_(o.Table);
    }
    bump_('rev'); return true;
  });
}

/* ---------- admin: products, tables, expenses, settings ---------- */
function saveProduct_(r) {
  const name = String(r.name || '').trim(), cat = String(r.category || '').trim(), price = Number(r.price);
  if (!name || !cat || !(price >= 0)) throw new Error('Please fill the category, dish name and price.');
  return withLock_(function () {
    if (r.id) {
      const row = findRow_('Products', 'ProductID', r.id); if (!row) throw new Error('Dish not found.');
      patch_('Products', row, { Category: cat, Name: name, Price: price, Available: !!r.available });
    } else {
      const all = rows_('Products'), sort = all.reduce(function (m, p) { return Math.max(m, num_(p.Sort)); }, 0) + 1;
      add_('Products', { ProductID: 'P' + Date.now().toString(36), Category: cat, Name: name, Price: price, Available: !!r.available, Sort: sort });
      const last = sheet_('Products').getLastRow(); sheet_('Products').getRange(last, 5).insertCheckboxes();
    }
    CacheService.getScriptCache().remove('menu'); bump_('rev'); return true;
  });
}
function deleteProduct_(r) {
  return withLock_(function () {
    const row = findRow_('Products', 'ProductID', r.id); if (row) sheet_('Products').deleteRow(row);
    CacheService.getScriptCache().remove('menu'); bump_('rev'); return true;
  });
}
function saveTable_(r) {
  const table = String(r.table || '').trim();
  if (!/^\d{1,3}$/.test(table)) throw new Error('Table number must be a number.');
  return withLock_(function () {
    if (findRow_('Tables', 'TableNo', table)) throw new Error('Table ' + table + ' already exists.');
    if (r.oldTable) {
      const row = findRow_('Tables', 'TableNo', r.oldTable); if (!row) throw new Error('Table not found.');
      if (one_('Tables', row).Status !== 'Available') throw new Error('A table with an open bill cannot be changed.');
      patch_('Tables', row, { TableNo: table, UpdatedAt: now_().stamp });
    } else add_('Tables', { TableNo: table, Status: 'Available', UpdatedAt: now_().stamp });
    bump_('rev'); return true;
  });
}
function deleteTable_(r) {
  return withLock_(function () {
    const row = findRow_('Tables', 'TableNo', r.table); if (!row) return true;
    if (one_('Tables', row).Status !== 'Available') throw new Error('A table with an open bill cannot be deleted.');
    sheet_('Tables').deleteRow(row); bump_('rev'); return true;
  });
}
function saveExpense_(r) {
  const item = String(r.item || '').trim(), cost = Number(r.cost), date = String(r.date || now_().date);
  if (!item || !(cost >= 0) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Please fill the date, item and cost.');
  return withLock_(function () {
    if (r.id) {
      const row = findRow_('Expenses', 'ExpenseID', r.id); if (!row) throw new Error('Expense not found.');
      patch_('Expenses', row, { Date: date, Item: item, Cost: cost, Note: r.note || '' });
    } else add_('Expenses', { ExpenseID: 'E' + Date.now().toString(36), Date: date, Item: item, Cost: cost, Note: r.note || '', CreatedAt: now_().stamp });
    bump_('rev'); return true;
  });
}
function deleteExpense_(r) {
  return withLock_(function () {
    const row = findRow_('Expenses', 'ExpenseID', r.id); if (row) sheet_('Expenses').deleteRow(row);
    bump_('rev'); return true;
  });
}

const EDITABLE = ['cafeName','tagline','address','phone','instagram','takeawayCharge','gstNo','fssaiNo','reviewUrl','footer','tipLine'];
function getSettings_() { const s = settings_(), o = {}; EDITABLE.forEach(function (k) { o[k] = s[k] || ''; }); return o; }
function saveSettings_(r) {
  return withLock_(function () {
    EDITABLE.forEach(function (k) { if (r.values && r.values[k] !== undefined) setSetting_(k, String(r.values[k])); });
    CacheService.getScriptCache().remove('menu'); bump_('rev'); return true;
  });
}