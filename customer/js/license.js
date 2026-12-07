/* Asks YOUR license sheet if this cafe is allowed to run.
   SUSPENDED = blocked. Anything else, or no answer = the cafe keeps working. */
(function () {
  'use strict';
  var C = window.CAFE_CONFIG || {};
  window.LICENSE_READY = new Promise(function (resolve) {
    if (!C.LICENSE_URL || /PASTE/.test(C.LICENSE_URL)) { resolve({ blocked: false }); return; }
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, 6000);
    fetch(C.LICENSE_URL + '?client=' + encodeURIComponent(C.CLIENT_ID || ''), { signal: ctl.signal })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        clearTimeout(timer);
        resolve({ blocked: j.status === 'SUSPENDED', message: j.message || '', status: j.status });
      })
      .catch(function () { clearTimeout(timer); resolve({ blocked: false }); });
  });
})();
