/* Cafe Nirvana - customer ordering page */
(function () {
  'use strict';
  var C = window.CAFE_CONFIG || {};
  var $ = function (s) { return document.querySelector(s); };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) { return '\u20B9' + (Number(n) || 0).toLocaleString('en-IN'); }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }

  var IMG = { 'Pizza': 'pizza-pull', 'Double Topping Pizza': 'pizza', 'Single Topping Pizza': 'pizza-green', 'Pizza Upgrades': 'pizza-board',
    'Veg Burgers': 'burger', 'Non-Veg Burgers': 'burger-board', 'Maggie': 'maggie', 'Sandwich': 'sandwich', 'Pastas': 'pasta',
    'Fries': 'fries', 'Milkshakes': 'shake', 'Ice Cream': 'icecream-cup', 'Coolers': 'cooler', 'Mastani': 'mastani',
    'Egg Items': 'egg', 'Water Bottle': 'water' };
  function catImg(n) { return 'assets/img/' + (IMG[n] || 'pizza-corn') + '.webp'; }

  /* developer credit (shown as buttons, the number and link are not printed on the page) */
  var DEV = { name: 'Pratik Solanke', role: 'Web Developer',
    whatsapp: '919405560764', linkedin: 'https://www.linkedin.com/in/pratiksolanke20/',
    message: 'Hi Pratik, I saw the Cafe Nirvana ordering app and I would like to know more.' };
  var WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88 2.64 0 5.12 1.03 6.99 2.9a9.83 9.83 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88zM20.46 3.49A11.8 11.8 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.9 11.9 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.17-3.48-8.42z"/></svg>';
  var LI_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zm1.78 13.02H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>';
  function renderDev() {
    var html = '<div class="dev"><small>Developed by</small><h4>' + esc(DEV.name) + '</h4><p>' + esc(DEV.role) + '</p>' +
      '<div class="dev-btns"><a class="dev-btn wa" target="_blank" rel="noopener noreferrer" href="https://wa.me/' + DEV.whatsapp +
      '?text=' + encodeURIComponent(DEV.message) + '" aria-label="Chat with the developer on WhatsApp">' + WA_ICON + '<span>WhatsApp</span></a>' +
      '<a class="dev-btn li" target="_blank" rel="noopener noreferrer" href="' + DEV.linkedin + '" aria-label="Developer profile on LinkedIn">' + LI_ICON + '<span>LinkedIn</span></a></div></div>';
    Array.prototype.forEach.call(document.querySelectorAll('.dev-slot'), function (el) { el.innerHTML = html; });
  }

  var T = (new URLSearchParams(location.search).get('table') || '').trim();
  var S = { menu: null, cat: 0, q: '', cart: {}, info: { hasOrder: false }, step: 1, type: 'Dine-in',
    name: '', phone: '', clientId: null, busy: false, err: '', last: null };
  var started = false, timerId = null, toastId = null;

  /* ---------- small helpers ---------- */
  function api(action, data) {
    return fetch(C.API_URL, { method: 'POST', redirect: 'follow', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action: action }, data || {})) })
      .then(function (r) { return r.json(); }, function () { throw new Error('No internet connection. Please try again.'); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'Something went wrong. Please try again.'); return j.data; });
  }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastId); toastId = setTimeout(function () { t.classList.remove('show'); }, 3000);
  }
  function gate(title, msg, retry) {
    $('#gateTitle').textContent = title; $('#gateMsg').textContent = msg;
    $('#gateBtn').hidden = !retry;
    view('gate');
  }
  function view(v) {
    ['menuView', 'doneView', 'gate'].forEach(function (id) { $('#' + id).hidden = (id !== v); });
    $('#boot').hidden = true;
    updateBar();
    window.scrollTo(0, 0);
  }
  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function lines() {
    return Object.keys(S.cart).map(function (k) { return S.cart[k]; });
  }
  function count() { return lines().reduce(function (a, l) { return a + l.qty; }, 0); }
  function subtotal() { return lines().reduce(function (a, l) { return a + l.qty * l.price; }, 0); }
  function charge() { return S.type === 'Takeaway' ? Number(S.menu.cafe.takeawayCharge || 0) : 0; }

  /* ---------- menu ---------- */
  function qtyHtml(id) {
    var q = S.cart[id] ? S.cart[id].qty : 0;
    return q
      ? '<button data-a="sub" aria-label="Remove one">&minus;</button><span>' + q + '</span><button data-a="add" aria-label="Add one">+</button>'
      : '<button class="add" data-a="add">ADD</button>';
  }
  function dishRow(it) {
    return '<div class="dish" data-id="' + esc(it.id) + '"><div><div class="dish-name">' + esc(it.name) +
      '</div><div class="dish-price">' + money(it.price) + '</div></div><div class="qty">' + qtyHtml(it.id) + '</div></div>';
  }
  function renderChips() {
    $('#chips').innerHTML = S.menu.categories.map(function (c, i) {
      return '<button class="chip' + (i === S.cat && !S.q ? ' on' : '') + '" data-i="' + i + '"><span class="chip-img"><img src="' +
        catImg(c.name) + '" alt="" loading="lazy"></span><span>' + esc(c.name) + '</span></button>';
    }).join('');
  }
  function renderCat() {
    var box = $('#catView'), cats = S.menu.categories;
    if (S.q) {
      var q = S.q.toLowerCase(), hits = [];
      cats.forEach(function (c) { c.items.forEach(function (it) { if (it.name.toLowerCase().indexOf(q) >= 0) hits.push(it); }); });
      box.innerHTML = '<div class="banner"><div class="banner-t"><small>' + hits.length + ' found</small><h2>Search results</h2></div></div>' +
        (hits.length ? hits.map(dishRow).join('') : '<p class="empty">No dish found. Try another word.</p>');
      return;
    }
    var c = cats[S.cat]; if (!c) { box.innerHTML = '<p class="empty">The menu is empty right now.</p>'; return; }
    box.innerHTML = '<div class="banner"><div class="banner-t"><small>' + c.items.length + ' dishes</small><h2>' + esc(c.name) +
      '</h2></div><div class="banner-img"><img src="' + catImg(c.name) + '" alt=""></div></div>' + c.items.map(dishRow).join('');
  }
  function renderAll() {
    $('#tagline').textContent = S.menu.cafe.tagline || '';
    renderChips(); renderCat(); renderNote(); renderMyOrder();
  }
  function renderNote() {
    var n = $('#tableNote');
    if (S.info.hasOrder) { n.hidden = false; n.textContent = 'Your table already has an order. Your new dine-in order will be added to the same bill.'; }
    else n.hidden = true;
  }
  function renderMyOrder() {
    var L = S.last, show = L && String(L.table) === T && (Date.now() - L.at) < 7200000;
    $('#myOrderBtn').hidden = !show;
  }
  function updateBar() {
    var n = count(), onMenu = !$('#menuView').hidden;
    $('#cbCount').textContent = n + (n === 1 ? ' item' : ' items');
    $('#cbTotal').textContent = money(subtotal());
    $('#cartBar').hidden = !(n > 0 && onMenu);
  }
  function change(id, d) {
    var it = findItem(id); if (!it) return;
    var cur = S.cart[id] ? S.cart[id].qty : 0, q = Math.max(0, Math.min(20, cur + d));
    if (q === 0) delete S.cart[id]; else S.cart[id] = { id: id, name: it.name, price: it.price, qty: q };
  }
  function findItem(id) {
    for (var i = 0; i < S.menu.categories.length; i++) {
      var its = S.menu.categories[i].items;
      for (var j = 0; j < its.length; j++) if (its[j].id === id) return its[j];
    }
    return null;
  }

  /* ---------- checkout sheet ---------- */
  function dots(n) { return '<div class="dots">' + [1, 2, 3].map(function (i) { return '<i class="' + (i <= n ? 'on' : '') + '"></i>'; }).join('') + '</div>'; }
  function head(title) { return '<div class="sheet-h"><h3>' + title + '</h3><button class="x" data-s="close" aria-label="Close">&times;</button></div>'; }
  var ICON_DINE = '<svg viewBox="0 0 48 48"><path d="M14 6v14M10 6v9a4 4 0 0 0 8 0V6M14 20v22M34 6c-4 3-6 9-6 15h6v21"/></svg>';
  var ICON_BAG = '<svg viewBox="0 0 48 48"><path d="M10 16h28l2 26H8l2-26zM17 16a7 7 0 0 1 14 0"/></svg>';
  var ICON_PIN = '<svg viewBox="0 0 24 24"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/></svg>';

  function renderSheet() {
    var el = $('#sheet'), h = '';
    if (S.step === 1) {
      h = head('Your details') + dots(1) +
        '<label for="fName">Your name</label><input id="fName" class="field" type="text" maxlength="40" autocomplete="name" placeholder="Enter your name" value="' + esc(S.name) + '">' +
        '<label for="fPhone">Mobile number</label><div class="phone"><span>+91</span><input id="fPhone" type="tel" inputmode="numeric" maxlength="10" autocomplete="tel-national" placeholder="10-digit number" value="' + esc(S.phone) + '"></div>' +
        '<p class="err" id="fErr">' + esc(S.err) + '</p><button class="wide gold" data-s="n1">Continue</button>';
    } else if (S.step === 2) {
      var ch = Number(S.menu.cafe.takeawayCharge || 0);
      h = head('How do you want your order?') + dots(2) +
        '<div class="types"><button class="type' + (S.type === 'Dine-in' ? ' on' : '') + '" data-t="Dine-in">' + ICON_DINE + '<b>Dine-in</b><small>Eat at your table</small></button>' +
        '<button class="type' + (S.type === 'Takeaway' ? ' on' : '') + '" data-t="Takeaway">' + ICON_BAG + '<b>Takeaway</b><small>Pack it as a parcel</small></button></div>' +
        (S.type === 'Takeaway' ? '<p class="info">A takeaway charge of ' + money(ch) + ' will be added to this order. Please wait at your table until it is ready.</p>'
          : (S.info.hasOrder ? '<p class="info">Your table already has an order. This order will be added to the same bill.</p>' : '')) +
        '<div class="row2"><button class="wide ghost" data-s="b2">Back</button><button class="wide gold" data-s="n2">Continue</button></div>';
    } else {
      var rows = lines().map(function (l) {
        return '<div class="sum-r"><span>' + l.qty + ' &times; ' + esc(l.name) + '</span><span>' + money(l.qty * l.price) + '</span></div>';
      }).join('');
      var extra = charge() ? '<div class="sum-r"><span>Takeaway charge</span><span>' + money(charge()) + '</span></div>' : '';
      h = head('Review and place order') + dots(3) +
        '<div class="sum"><div class="sum-r"><b>Table ' + esc(T) + '</b><b>' + esc(S.type) + '</b></div>' + rows + extra +
        '<div class="sum-r t"><span>Total</span><span>' + money(subtotal() + charge()) + '</span></div></div>' +
        '<div class="loc">' + ICON_PIN + '<span>To keep orders genuine, we check that you are at the cafe (within ' + esc(S.menu.cafe.radius) + ' metres). Please allow location access when your phone asks. Your location is used only for this check.</span></div>' +
        (S.err ? '<div class="errbox">' + esc(S.err) + '</div>' : '') +
        '<div class="row2"><button class="wide ghost" data-s="b3"' + (S.busy ? ' disabled' : '') + '>Back</button><button class="wide gold" data-s="go" id="goBtn"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? esc(S.busyText || 'Please wait...') : (S.err ? 'Try again' : 'Confirm location &amp; Place Order')) + '</button></div>';
    }
    el.innerHTML = h;
  }
  function openSheet() { S.step = 1; S.err = ''; renderSheet(); $('#sheetWrap').hidden = false; document.body.classList.add('lock'); }
  function closeSheet() { if (S.busy) return; $('#sheetWrap').hidden = true; document.body.classList.remove('lock'); }

  function sheetClick(e) {
    var b = e.target.closest('[data-s],[data-t]'); if (!b) return;
    if (b.dataset.t) { S.type = b.dataset.t; renderSheet(); return; }
    var a = b.dataset.s;
    if (a === 'close') return closeSheet();
    if (a === 'n1') {
      var name = ($('#fName').value || '').trim(), phone = ($('#fPhone').value || '').replace(/\D/g, '');
      S.name = name; S.phone = phone;
      if (name.length < 2) { S.err = 'Please enter your name.'; renderSheet(); return; }
      if (!/^[6-9]\d{9}$/.test(phone)) { S.err = 'Please enter a valid 10-digit mobile number.'; renderSheet(); return; }
      S.err = ''; save('nv_user', { name: name, phone: phone }); S.step = 2; renderSheet();
    } else if (a === 'b2') { S.step = 1; S.err = ''; renderSheet(); }
    else if (a === 'n2') { S.step = 3; S.err = ''; renderSheet(); }
    else if (a === 'b3') { S.step = 2; S.err = ''; renderSheet(); }
    else if (a === 'go') submit();
  }

  /* ---------- location + order ---------- */
  function getPos() {
    return new Promise(function (res, rej) {
      if (!navigator.geolocation) return rej({ code: 0 });
      navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    });
  }
  function dist(a1, o1, a2, o2) {
    var R = 6371000, d = Math.PI / 180, x = (a2 - a1) * d, y = (o2 - o1) * d;
    var h = Math.pow(Math.sin(x / 2), 2) + Math.cos(a1 * d) * Math.cos(a2 * d) * Math.pow(Math.sin(y / 2), 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function geoMsg(e) {
    if (e && e.code === 1) return 'Location is blocked. Please allow location access for this page in your phone or browser settings, then tap Try again.';
    if (e && e.code === 3) return 'Your phone could not find your location in time. Please switch on GPS, then tap Try again.';
    if (e && e.code === 0) return 'This browser cannot share your location. Please open the page in Chrome or Safari.';
    return 'We could not read your location. Please switch on GPS, then tap Try again.';
  }
  function busy(on, text) { S.busy = on; S.busyText = text; renderSheet(); }

  function submit() {
    if (S.busy || !count()) return;
    S.err = ''; busy(true, 'Checking your location...');
    S.clientId = S.clientId || uid();
    var cafe = S.menu.cafe, pos;
    getPos().then(function (p) {
      pos = p.coords;
      var d = dist(pos.latitude, pos.longitude, cafe.lat, cafe.lng);
      if (d > cafe.radius) { var e = new Error('You are too far from the cafe (about ' + Math.round(d) + ' m away). Orders are accepted only within ' + cafe.radius + ' m of the cafe.'); e.keep = true; throw e; }
      busy(true, 'Placing your order...');
      return api('placeOrder', { table: T, name: S.name, phone: S.phone, orderType: S.type, clientId: S.clientId,
        lat: pos.latitude, lng: pos.longitude, items: lines().map(function (l) { return { id: l.id, qty: l.qty }; }) });
    }).then(function (r) {
      S.last = { table: T, orderNo: r.orderNo, billNo: r.billNo, type: r.orderType, total: r.total, at: Date.now() };
      save('nv_last', S.last);
      S.cart = {}; S.clientId = null; S.busy = false; S.err = '';
      $('#sheetWrap').hidden = true; document.body.classList.remove('lock');
      S.info.hasOrder = true; renderAll(); showDone();
    }).catch(function (e) {
      var m = e && e.message ? e.message : geoMsg(e);
      if (e && typeof e.code === 'number' && !e.message) m = geoMsg(e);
      m = String(m).replace(/^(FAR|LOCATION):\s*/, '');
      S.busy = false; S.err = m; renderSheet();
    });
  }

  /* ---------- order placed screen ---------- */
  function showDone() {
    var L = S.last; if (!L) return;
    $('#orderNo').textContent = 'Order #' + L.orderNo;
    $('#doneType').textContent = L.type;
    $('#svcRow').hidden = L.type !== 'Dine-in';
    view('doneView'); startTimer();
  }
  function startTimer() {
    clearInterval(timerId);
    var total = 900, circ = 339.29, fg = $('#ringFg');
    function upd() {
      var left = Math.max(0, total - Math.floor((Date.now() - S.last.at) / 1000));
      var m = Math.floor(left / 60), s = left % 60;
      $('#tClock').textContent = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
      fg.style.strokeDashoffset = String(circ * (1 - left / total));
      $('#timerMsg').textContent = left > 0
        ? (S.last.type === 'Takeaway' ? 'Your parcel is being prepared. Please wait at your table.' : 'Your order is being prepared with care.')
        : 'Taking longer than expected? Please call the waiter.';
    }
    upd(); timerId = setInterval(upd, 1000);
  }
  function service(type, btn) {
    if (btn.disabled) return; btn.disabled = true;
    api('requestService', { table: T, type: type }).then(function () {
      toast(type === 'Water' ? 'Water is on its way.' : 'A waiter will be with you shortly.');
      setTimeout(function () { btn.disabled = false; }, 120000);
    }).catch(function (e) { btn.disabled = false; toast(e.message); });
  }

  /* ---------- review ---------- */
  var TPL = ['Loved the food and the vibe at Cafe Nirvana! Quick service and great taste. Highly recommended!',
    'Had a wonderful time at Cafe Nirvana. The pizza and shakes were delicious. Will visit again soon!',
    'Great place to hang out with friends and family. Tasty food and friendly staff. Five stars!'];
  function openReview() {
    var h = head('Give us a review') +
      '<p style="margin:0 0 8px;color:#826f64;font-size:13.5px">Pick a message, edit it if you like, then tap the button. We copy it for you and open Google Maps. Paste it in the review box.</p>' +
      '<div class="tpl">' + TPL.map(function (t, i) { return '<button data-r="' + i + '" class="' + (i === 0 ? 'on' : '') + '">Message ' + (i + 1) + '</button>'; }).join('') + '</div>' +
      '<textarea id="revText" class="field">' + esc(TPL[0]) + '</textarea>' +
      '<button class="wide gold" data-r="go">Copy &amp; open Google Maps</button>';
    $('#revSheet').innerHTML = h; $('#revWrap').hidden = false; document.body.classList.add('lock');
  }
  function closeReview() { $('#revWrap').hidden = true; document.body.classList.remove('lock'); }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).catch(function () { return legacyCopy(t); });
    return Promise.resolve(legacyCopy(t));
  }
  function legacyCopy(t) {
    var a = document.createElement('textarea'); a.value = t; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    document.body.removeChild(a);
  }
  function revClick(e) {
    var b = e.target.closest('[data-s],[data-r]'); if (!b) return;
    if (b.dataset.s === 'close') return closeReview();
    var r = b.dataset.r;
    if (r === 'go') {
      var url = S.menu.cafe.reviewUrl;
      copyText($('#revText').value).then(function () { toast('Review copied. Paste it on Google Maps.'); });
      if (url) window.open(url, '_blank', 'noopener');
      closeReview();
    } else if (r !== undefined) {
      $('#revText').value = TPL[Number(r)];
      Array.prototype.forEach.call(document.querySelectorAll('.tpl button'), function (x) { x.classList.toggle('on', x === b); });
    }
  }

  /* ---------- start ---------- */
  function start() {
    started = true;
    $('#tableNo').textContent = T;
    var u = load('nv_user'); if (u) { S.name = u.name || ''; S.phone = u.phone || ''; }
    S.last = load('nv_last');
    renderDev(); renderAll(); view('menuView');

    $('#chips').addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      S.cat = Number(b.dataset.i); S.q = ''; $('#q').value = '';
      renderChips(); renderCat(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    });
    $('#q').addEventListener('input', function () {
      S.q = this.value.trim().length >= 2 ? this.value.trim() : ''; renderChips(); renderCat();
    });
    $('#catView').addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return;
      var row = b.closest('.dish'), id = row.dataset.id;
      change(id, b.dataset.a === 'add' ? 1 : -1);
      row.querySelector('.qty').innerHTML = qtyHtml(id); updateBar();
    });
    $('#cbGo').addEventListener('click', openSheet);
    $('#sheet').addEventListener('click', sheetClick);
    $('#sheetWrap').addEventListener('click', function (e) { if (e.target === this) closeSheet(); });
    $('#revSheet').addEventListener('click', revClick);
    $('#revWrap').addEventListener('click', function (e) { if (e.target === this) closeReview(); });
    $('#myOrderBtn').addEventListener('click', showDone);
    $('#btnWater').addEventListener('click', function () { service('Water', this); });
    $('#btnWaiter').addEventListener('click', function () { service('Waiter', this); });
    $('#btnReview').addEventListener('click', openReview);
    $('#btnMore').addEventListener('click', function () {
      api('tableInfo', { table: T }).then(function (i) { S.info = i; renderNote(); }).catch(function () { /* ignore */ });
      view('menuView');
    });
    var hero = $('#hero');
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      hero.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      hero.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });
    hero.addEventListener('pointerleave', function () { hero.style.setProperty('--mx', 0); hero.style.setProperty('--my', 0); });
  }

  function loadAll() {
    return Promise.all([api('getMenu'), api('tableInfo', { table: T })]).then(function (r) {
      S.menu = r[0]; save('nv_menu', r[0]); S.info = r[1];
      if (!S.info.valid) return gate('Table not found', 'This QR code is not valid. Please ask the staff for help.');
      if (!started) start(); else { renderAll(); updateBar(); }
    });
  }

  function boot() {
    if (!C.API_URL || /PASTE/.test(C.API_URL)) return gate('Almost ready', 'This ordering page is not connected yet. Please ask the staff.');
    if (!/^\d{1,3}$/.test(T)) return gate('Please scan your table QR', 'Scan the QR code placed on your table to see the menu and place your order.');
    (window.LICENSE_READY || Promise.resolve({})).then(function (lic) {
      if (lic.blocked) return gate('Service paused', lic.message || 'Ordering is not available right now. Please ask the staff.');
      var cached = load('nv_menu');
      if (cached && cached.categories) { S.menu = cached; start(); }
      return loadAll();
    }).catch(function (e) {
      if (!started) { var g = $('#gateBtn'); gate('No connection', (e && e.message) || 'Please check your internet and try again.', true); g.onclick = function () { location.reload(); }; }
    });
  }
  boot();
})();
