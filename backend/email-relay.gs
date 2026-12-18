/**
 * FREE email sender using your own Gmail via Google Apps Script.
 * 1. Go to script.google.com > New project > paste this file.
 * 2. Change SECRET to a long random string (same value goes in Render as APPS_SCRIPT_SECRET).
 * 3. Deploy > New deployment > type: Web app > Execute as: Me > Who has access: Anyone > Deploy. Authorize when asked.
 * 4. Copy the Web app URL (ends with /exec) into Render as APPS_SCRIPT_URL.
 * Free Gmail accounts have a daily sending limit (roughly 100 recipients/day) - enough for a pilot.
 */
const SECRET = 'change-me-shared-secret';

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.secret !== SECRET) return out({ ok: false, error: 'forbidden' });
    MailApp.sendEmail({ to: d.to, subject: d.subject, body: d.text, htmlBody: d.html, name: d.name || 'CR Classroom' });
    return out({ ok: true });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  }
}
function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
