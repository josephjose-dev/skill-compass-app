// Router.gs — Main doPost dispatcher for Skill Compass backend

function doPost(e) {
  function jsonResponse(obj) {
    return ContentService.createTextOutput(JSON.stringify(obj))
      .setMimeType(ContentService.MimeType.JSON);
  }

  if (!e || !e.postData || typeof e.postData.contents !== "string") {
    return jsonResponse({ ok: false, error: "missing_post_data" });
  }

  // 8 KB payload ceiling
  if (e.postData.contents.length > 8192) {
    return jsonResponse({ ok: false, error: "payload_too_large" });
  }

  var data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonResponse({ ok: false, error: "invalid_json" });
  }

  if (!data || typeof data !== "object") {
    return jsonResponse({ ok: false, error: "invalid_payload" });
  }

  if (data.action === "reason") {
    var vReason = Validate.validateReason(data);
    if (!vReason.valid) {
      return jsonResponse({ ok: false, error: vReason.error });
    }
    var reasonResult = Gemini.generateCounselorNote(data);
    return jsonResponse(reasonResult);
  }

  if (data.action === "consult") {
    var vConsult = Validate.validateConsult(data);
    if (!vConsult.valid) {
      return jsonResponse({ ok: false, error: vConsult.error });
    }
    var consultResult = Gemini.consultCareerDoubt(vConsult.data);
    return jsonResponse(consultResult);
  }

  if (data.action === "submit") {
    var vSubmit = Validate.validateSubmit(data);
    if (!vSubmit.valid) {
      return jsonResponse({ ok: false, error: vSubmit.error });
    }
    var submitResult = Store.submit(vSubmit);
    return jsonResponse(submitResult);
  }

  return jsonResponse({ ok: false, error: "unknown_action" });
}
