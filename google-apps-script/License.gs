/* ==========================================================
   CAFE NIRVANA - License.gs
   Lives in YOUR OWN Google account, NOT the client's.
   Answers one question: is this client ACTIVE, WARNING or SUSPENDED?
   ========================================================== */
const LIC_SHEET = 'Licenses';
const LIC_COLS = ['Client ID', 'Cafe Name', 'Status', 'Message', 'Due Date'];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Licenses')
    .addItem('Set up sheet', 'setupLicenseSheet')
    .addToUi();
}

function setupLicenseSheet() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(LIC_SHEET) || ss.getSheets()[0].setName(LIC_SHEET);
  sh.getRange(1, 1, 1, 5).setValues([LIC_COLS]).setBackground('#1F2937')
    .setFontColor('#FFFFFF').setFontWeight('bold').setHorizontalAlignment('center');
  sh.setFrozenRows(1);
  sh.setColumnWidths(1, 2, 160); sh.setColumnWidth(3, 130); sh.setColumnWidth(4, 340); sh.setColumnWidth(5, 130);
  sh.getRange(2, 5, 199, 1).setNumberFormat('@');
  if (sh.getRange(2, 1).getValue() === '') {
    sh.getRange(2, 1, 1, 5).setValues([['NIRVANA-001', 'Cafe Nirvana', 'ACTIVE', '', '']]);
  }
  const rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['ACTIVE', 'WARNING', 'SUSPENDED'], true).setAllowInvalid(false).build();
  sh.getRange(2, 3, 199, 1).setDataValidation(rule).setFontWeight('bold').setHorizontalAlignment('center');
  const rng = sh.getRange(2, 3, 199, 1);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('ACTIVE').setBackground('#BBF7D0').setFontColor('#166534').setRanges([rng]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('WARNING').setBackground('#FEF08A').setFontColor('#854D0E').setRanges([rng]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('SUSPENDED').setBackground('#FECACA').setFontColor('#991B1B').setRanges([rng]).build()
  ]);
  ss.toast('License sheet is ready.', 'Licenses', 6);
}

function doGet(e) {
  const id = String((e && e.parameter && e.parameter.client) || '').trim().slice(0, 60);
  const cache = CacheService.getScriptCache(), key = 'lic_' + id;
  const hit = cache.get(key);
  if (hit) return out_(hit);

  const res = { status: 'UNKNOWN', message: '', dueDate: '', cafe: '' };
  const sh = SpreadsheetApp.getActive().getSheetByName(LIC_SHEET);
  if (id && sh && sh.getLastRow() > 1) {
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues();
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === id) {
        let s = String(rows[i][2]).trim().toUpperCase();
        if (s !== 'WARNING' && s !== 'SUSPENDED') s = 'ACTIVE';
        const d = rows[i][4];
        res.status = s;
        res.cafe = String(rows[i][1]);
        res.message = String(rows[i][3]);
        res.dueDate = (d instanceof Date) ? Utilities.formatDate(d, 'Asia/Kolkata', 'dd MMM yyyy') : String(d);
        break;
      }
    }
  }
  const txt = JSON.stringify(res);
  cache.put(key, txt, 30);
  return out_(txt);
}

function out_(txt) {
  return ContentService.createTextOutput(txt).setMimeType(ContentService.MimeType.JSON);
}