// 2026-11-02: every student types the school code on the first screen (no ?s= link, no default code).
// vm page stubs: type the code and submit the form, as a student would.
// 2026-11-30: the page opens on the welcome screen under the open code; a code is typed via "Have a school code?".
async function enterSchoolCode(node, code = '100') {
  if (!node('schoolCodeForm').onsubmit) node('changeCode').onclick();
  node('schoolCode').value = code;
  await node('schoolCodeForm').onsubmit({ preventDefault() {} });
}
// Browser e2e: type the code, press Enter, and wait for the welcome screen's Start button.
async function typeSchoolCode(page, code = '100') {
  if (!await page.locator('#schoolCode').count()) await page.locator('#changeCode').click();
  await page.locator('#schoolCode').fill(code);
  await page.locator('#schoolCode').press('Enter');
  await page.locator('#start').waitFor();
}
module.exports = { enterSchoolCode, typeSchoolCode };
