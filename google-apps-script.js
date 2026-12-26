/**
 * RentoMinto — Free Google Sheets Lead Webhook (Google Apps Script)
 * -----------------------------------------------------------------
 * SETUP (2 minutes):
 * 1. Open Google Sheets (sheets.google.com) -> Create a new sheet named "RentoMinto Leads".
 * 2. Go to Extensions -> Apps Script.
 * 3. Delete any default code and paste this ENTIRE file.
 * 4. Click Deploy -> New deployment -> Select type: Web app.
 * 5. Set:
 *      - Description: RentoMinto Leads Webhook
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 6. Click Deploy -> Authorize access -> Copy the "Web app URL" (ends with /exec).
 * 7. Paste that URL into `leadWebhookUrl` inside app.js!
 */

const SHEET_NAME = 'Leads';
const HEADERS = [
  'Timestamp (IST)',
  'Name',
  'Phone',
  'City',
  'Machine',
  'Form Location',
  'GCLID',
  'UTM Source',
  'UTM Medium',
  'UTM Campaign',
  'UTM AdGroup',
  'UTM Term',
  'Landing URL'
];

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const data = JSON.parse(raw);
    const sheet = getOrCreateSheet();

    const istTime = Utilities.formatDate(
      new Date(),
      'Asia/Kolkata',
      'yyyy-MM-dd HH:mm:ss'
    );

    sheet.appendRow([
      istTime,
      data.name || '',
      data.phone ? "'" + String(data.phone) : '', // Keeps leading +91/0 formatting clean
      data.city || '',
      data.product || '',
      data.formLocation || '',
      data.gclid || '',
      data.utm_source || '',
      data.utm_medium || '',
      data.utm_campaign || '',
      data.utm_adgroup || '',
      data.utm_term || '',
      data.landing_url || ''
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ status: 'ok' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ status: 'error', message: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Health check — open your Web App URL in browser to verify deployment works
function doGet() {
  return ContentService
    .createTextOutput(JSON.stringify({ status: 'ok', service: 'RentoMinto Lead Webhook' }))
    .setMimeType(ContentService.MimeType.JSON);
}
