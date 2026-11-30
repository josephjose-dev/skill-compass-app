// Display-only provenance. This module never reads or changes scores or ranking.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./school-text.js"));
  else root.CourseOptions = factory(root.SchoolText);
}(typeof globalThis === "object" ? globalThis : this, function (Text) {
  "use strict";
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("focusin", event => {
      if (event.target.matches(".course-demand > summary:focus-visible")) event.target.parentElement.open = true;
    });
  }
  const escape = Text.escapeHtml;
  function valid(item) {
    try { return Boolean(item?.source?.publisher && new URL(item.source.url).protocol === "https:" && /^\d{4}-\d{2}-\d{2}$/.test(item.verifiedOn)); }
    catch { return false; }
  }
  const date = value => new Date(value + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const provenance = item => escape(Text.t("options.source", { publisher: item.source.publisher, date: date(item.verifiedOn) }));
  const link = (url, label) => `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)}</a>`;
  return function courseOptions(courseId, data) {
    const entry = data?.[courseId];
    if (!entry) return "";
    let html = "";
    if (valid(entry.demand) && entry.demand.source.quote) {
      const d = entry.demand, claim = escape(d.source.quote);
      html += `<details class="course-demand"><summary>${escape(Text.t("options.demand"))}</summary><p>${claim}</p>` +
        `<p>${escape(Text.t("options.scope"))}</p><p>${link(d.source.url, Text.t("options.demandLink"))}</p><p>${provenance(d)}</p></details>` +
        // Paper cannot be tapped open: the printed report shows the label with its source in full.
        `<div class="course-demand-print"><p><strong>${escape(Text.t("options.demand"))}</strong></p><p>${claim}</p>` +
        `<p>${escape(Text.t("options.scope"))}</p><p>${provenance(d)}</p><p class="full-url">${escape(d.source.url)}</p></div>`;
    }
    if (valid(entry.abroad) && entry.abroad.route && entry.abroad.caveat) {
      const route = entry.abroad;
      const sources = (route.sources?.length ? route.sources : [route.source]).filter(s => valid({ source: s, verifiedOn: s.verifiedOn }));
      html += `<section class="course-abroad"><h3>${escape(Text.t("options.abroad"))}</h3><p>${escape(Text.t("options.disclaimer"))}</p>` +
        `<p>${escape(route.route)}</p><p>${escape(route.caveat)}</p>${sources.map(s => `<p>${link(s.url, Text.t("options.sourceLink", { publisher: s.publisher }))}</p><p>${provenance({ source: s, verifiedOn: s.verifiedOn })}</p>`).join("")}</section>`;
    }
    return html;
  };
}));
