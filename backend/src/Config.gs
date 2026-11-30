// Config.gs — Skill Compass backend configuration
// Shared between Apps Script and local emulator

var CONFIG = {
  APP_VERSION: "2026-10-09.1",
  PROMPT_VERSION: "2026-09-26.v2",
  AMBIGUITY_SPREAD: 15,
  // Models attempted on transient failure (live probes 2026-09-25):
  //   3.5-flash-lite: ultra-fast (~1.3s), high availability, no thinkingConfig support.
  //   3.1-flash-lite: fast, reliable fallback, accepts thinkingConfig.
  //   3.6-flash: honours thinkingBudget:0, subject to strict free-tier RPM limits.
  GEMINI_MODELS: ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"],
  DEFAULT_MAX_DAILY_GEMINI_CALLS: 300,
  DEFAULT_MAX_TOTAL_SPEND_INR: 650,
  RATE_LIMIT_PER_MINUTE: 120,
  LOCK_TIMEOUT_MS: 5000,
  WORST_CASE_INPUT_TOKENS: 1500,
  MAX_OUTPUT_TOKENS: 1200, // includes thinking tokens if a fallback model thinks
  USD_INR: 95.5,
  TAX_MULTIPLIER: 1.215,
  // Pricing effective dates (USD per 1M tokens)
  // Switches automatically at 2027-01-01 00:00 IST
  PRICING: [
    { from: "2026-01-01", in: 0.75, out: 3.75 },
    { from: "2027-01-01", in: 1.50, out: 7.50 }
  ],
  FEATURES: {
    leadCapture: false,
    whatsappShare: false,
    bvmWhatsapp: false
  },
  ALLOWED_DISTRICTS: [
    "Alappuzha",
    "Ernakulam",
    "Idukki",
    "Kannur",
    "Kasaragod",
    "Kollam",
    "Kottayam",
    "Kozhikode",
    "Malappuram",
    "Palakkad",
    "Pathanamthitta",
    "Thiruvananthapuram",
    "Thrissur",
    "Wayanad",
    "Outside Kerala",
    "Prefer not to say"
  ],
  ALLOWED_DEVICES: ["mobile", "tablet", "desktop"]
};

/**
 * Returns the effective token pricing for a given Date in Asia/Kolkata timezone.
 * @param {Date} [d] Optional date; defaults to now.
 * @return {{from: string, in: number, out: number}}
 */
function getPricingForDate(d) {
  var date = d || new Date();
  var dateStr = Utilities.formatDate(date, "Asia/Kolkata", "yyyy-MM-dd");
  var selected = CONFIG.PRICING[0];
  for (var i = 0; i < CONFIG.PRICING.length; i++) {
    if (dateStr >= CONFIG.PRICING[i].from) {
      selected = CONFIG.PRICING[i];
    }
  }
  return selected;
}
