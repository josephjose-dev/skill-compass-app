/* Nearby colleges on the results screen (ADR-0008). Added under each top-3 Course, after the unchanged
   well-known list. The phone's location is asked for only when the student taps the button, is kept in
   this page's memory (rounded to about 1 km) and is used for nothing but the distances shown. It is never
   put in a request, URL, log, storage, the saved Response, the report or analytics. This file has no
   network, storage or logging calls. Location never changes the top 3: it only orders the colleges. */
(function () {
  'use strict';
  const t = SchoolText.t, escapeHtml = SchoolText.escapeHtml;
  // Lives only in this page's memory; gone on reload.
  const memory = { origin: null, district: undefined, notice: null, locating: false };
  let page = null;

  const coarse = degrees => Math.round(degrees * 100) / 100;
  const nearHome = () => page.plans?.where === 'near_home';
  function districtChoices() {
    const known = new Set(KeralaColleges.districts.map(d => d.name.toLowerCase()));
    return SchoolPlans.options.district.filter(([id]) => known.has(id));
  }
  const labelOf = id => (districtChoices().find(([value]) => value === id) || [])[1];
  function view(courseId) {
    return NearbyColleges.forCourse(KeralaColleges, { courseId, origin: memory.origin, district: memory.district, nearHome: nearHome() });
  }
  function itemHtml(item) {
    const meta = [t(item.linkKind === 'official' ? 'nearby.item.link.official' : 'nearby.item.link.listing'), t('nearby.item.district', { district: item.district })];
    return `<li><a class="nearby-name" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.name)}</a>` +
      `<span class="nearby-distance">${escapeHtml(t('nearby.item.distance', { km: item.distanceKm }))}${item.approximate ? '. ' + escapeHtml(t('nearby.item.approximate')) : ''}</span>` +
      `<span class="nearby-meta">${escapeHtml(meta.join(' · '))}</span><span class="full-url">${escapeHtml(item.url)}</span>` +
      `<small>${t('nearby.item.checked')}${escapeHtml(item.verifiedOn)}</small></li>`;
  }
  function sectionHtml(index, courseId) {
    const result = view(courseId);
    const heading = `<h3 id="nearbyHeading${index}">${t('nearby.list.heading')}</h3>`;
    let body;
    if (result.status === 'not-listed') body = `<p>${t('nearby.list.not.listed')}</p>`;
    else if (result.status === 'needs-location') body = `<p>${t('nearby.list.choose.location')}</p>`;
    else if (result.status === 'outside-kerala') body = `<p>${t('nearby.list.outside.kerala')}</p>`;
    else if (result.status === 'none-nearby') body = `<p>${escapeHtml(t('nearby.list.none.nearby', { n: result.districtsCovered }))}</p>`;
    else body = `<ul class="sourced-links">${result.items.map(itemHtml).join('')}</ul>` +
      `<p class="nearby-attribution">${t('nearby.list.attribution')} <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">${t('nearby.list.attribution.link')}</a></p>`;
    return `<div class="nearby-list">${heading}${body}</div>`;
  }
  function statusText() {
    if (memory.locating) return t('nearby.panel.locating');
    if (memory.notice) return t(memory.notice === 'denied' ? 'nearby.panel.denied' : 'nearby.panel.unavailable');
    if (memory.origin) return Array.isArray(KeralaColleges.boundary) && !NearbyColleges.inKerala(KeralaColleges.boundary, memory.origin)
      ? t('nearby.panel.basis.outside') : t('nearby.panel.basis.device');
    const label = labelOf(memory.district);
    return label ? t('nearby.panel.basis.district', { district: label }) : '';
  }
  function panelHtml() {
    const empty = new Set(NearbyColleges.districtsWithoutColleges(KeralaColleges).map(name => name.toLowerCase()));
    const options = districtChoices().map(([id, label]) => `<option value="${escapeHtml(id)}"${memory.district === id ? ' selected' : ''}>` +
      `${escapeHtml(empty.has(id) ? t('nearby.panel.district.none', { district: label }) : label)}</option>`).join('');
    return `<section id="nearbyPanel" aria-labelledby="nearbyPanelHeading"><h2 id="nearbyPanelHeading">${t('nearby.panel.heading')}</h2>` +
      `<p>${t('nearby.panel.privacy')}</p><p>${t('nearby.panel.same.courses')}</p>` +
      `<div class="nearby-controls"><button type="button" id="nearbyLocate"${memory.locating ? ' disabled' : ''}>${t('nearby.panel.find')}</button>` +
      `<label for="nearbyDistrict">${t('nearby.panel.district.label')}</label>` +
      `<select id="nearbyDistrict"><option value="">${t('nearby.panel.district.placeholder')}</option>${options}</select></div>` +
      `<p id="nearbyStatus" role="status">${escapeHtml(statusText())}</p>` +
      (nearHome() ? `<p>${t('nearby.panel.near.home')}</p>` : '') + '</section>';
  }
  function render() {
    const articles = page && [...page.main.querySelectorAll('.course-result')];
    if (!articles || !articles.length) return;
    const focused = document.activeElement && document.activeElement.id;
    page.main.querySelectorAll('#nearbyPanel, .nearby-list').forEach(node => node.remove());
    articles[0].insertAdjacentHTML('beforebegin', panelHtml());
    articles.forEach((article, index) => article.insertAdjacentHTML('beforeend', sectionHtml(index, page.ranking[index].id)));
    document.getElementById('nearbyLocate').onclick = locate;
    document.getElementById('nearbyDistrict').onchange = event => {
      memory.district = event.target.value || null; memory.origin = null; memory.notice = null; render();
    };
    if (focused && ['nearbyLocate', 'nearbyDistrict'].includes(focused)) document.getElementById(focused).focus();
  }
  function locate() {
    if (!navigator.geolocation) { memory.notice = 'unavailable'; render(); return; }
    memory.locating = true; memory.notice = null; render();
    navigator.geolocation.getCurrentPosition(position => {
      memory.locating = false;
      memory.origin = { lat: coarse(position.coords.latitude), lon: coarse(position.coords.longitude) };
      render();
    }, error => {
      memory.locating = false; memory.notice = error && error.code === 1 ? 'denied' : 'unavailable'; render();
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 });
  }
  // Called after the report is drawn, and again when a recovered save redraws it.
  function mount(main, { ranking, plans }) {
    page = { main, ranking, plans };
    // The district the student gave on the plans screen stands in until they tap the button.
    if (memory.district === undefined) memory.district = (districtChoices().find(([id]) => id === plans?.district) || [])[0];
    render();
  }
  window.SchoolNearby = { mount };
}());
