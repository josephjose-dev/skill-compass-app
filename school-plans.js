/* Same-origin plans contract, shared by the browser and submit. Never scoring input. */
(function (root, factory) {
  const contract = factory();
  if (typeof module === 'object' && module.exports) module.exports = contract;
  else root.SchoolPlans = contract;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const SchoolText = typeof module === 'object' && module.exports ? require('./school-text.js') : globalThis.SchoolText;
  const options = {
    years: [['3', SchoolText.t("plans.threeYears")], ['4', SchoolText.t("plans.fourYears")], ['5plus', SchoolText.t("plans.fiveYears")], ['not_sure', SchoolText.t("plans.not.sure.yet")]],
    where: [['near_home', SchoolText.t("plans.near.my.home")], ['kerala', SchoolText.t("plans.anywhere.in.kerala")], ['outside_ok', SchoolText.t("plans.outside.kerala.too")]],
    district: [['alappuzha', SchoolText.t("plans.alappuzha")], ['ernakulam', SchoolText.t("plans.ernakulam")], ['idukki', SchoolText.t("plans.idukki")],
      ['kannur', SchoolText.t("plans.kannur")], ['kasaragod', SchoolText.t("plans.kasaragod")], ['kollam', SchoolText.t("plans.kollam")], ['kottayam', SchoolText.t("plans.kottayam")],
      ['kozhikode', SchoolText.t("plans.kozhikode")], ['malappuram', SchoolText.t("plans.malappuram")], ['palakkad', SchoolText.t("plans.palakkad")],
      ['pathanamthitta', SchoolText.t("plans.pathanamthitta")], ['thiruvananthapuram', SchoolText.t("plans.thiruvananthapuram")],
      ['thrissur', SchoolText.t("plans.thrissur")], ['wayanad', SchoolText.t("plans.wayanad")], ['outside_kerala', SchoolText.t("plans.outside.kerala")], ['prefer_not', SchoolText.t("plans.prefer.not.to.say")]]
  };
  for (const key of ['years', 'where']) options[key].push(['other', SchoolText.t('written.other.type.your.own.answer')]);
  function valid(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value) &&
      Object.keys(value).length === 3 && Object.keys(value).every(key => Object.hasOwn(options, key)) &&
      Object.entries(options).every(([key, choices]) => Object.hasOwn(value, key) && choices.some(([id]) => id === value[key]));
  }
  return { options, valid };
}));
