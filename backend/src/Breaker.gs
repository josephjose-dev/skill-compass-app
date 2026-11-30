// Breaker.gs — Circuit breaker and token spend accounting for Gemini calls

var Breaker = {
  /**
   * Calculates token cost in milli-INR (1 INR = 1000 milli-INR).
   * @param {number} inputTokens
   * @param {number} outputTokens
   * @param {number} thinkingTokens
   * @param {{in: number, out: number}} pricing
   * @return {number} Cost in milli-INR
   */
  calculateCostMilli: function(inputTokens, outputTokens, thinkingTokens, pricing) {
    var totalOutput = (outputTokens || 0) + (thinkingTokens || 0);
    var usdCost = ((inputTokens || 0) * pricing.in + totalOutput * pricing.out) / 1000000;
    var inrCost = usdCost * CONFIG.USD_INR * CONFIG.TAX_MULTIPLIER;
    return Math.round(inrCost * 1000);
  },

  /**
   * Reserves spend and increments the daily counter under the script lock.
   * @param {Date} [now]
   * @return {{allowed: boolean, reason?: string, reservation?: object}}
   */
  reserveSpend: function(now) {
    var date = now || new Date();
    var lock = LockService.getScriptLock();
    var hasLock = false;
    try {
      hasLock = lock.tryLock(CONFIG.LOCK_TIMEOUT_MS);
    } catch (e) {
      hasLock = false;
    }

    if (!hasLock) {
      return { allowed: false, reason: "busy" };
    }

    try {
      var props = PropertiesService.getScriptProperties();
      var todayKey = "GEMINI_CALLS_" + Utilities.formatDate(date, "Asia/Kolkata", "yyyy-MM-dd");
      var dailyCalls = parseInt(props.getProperty(todayKey) || "0", 10);
      var maxDaily = parseInt(props.getProperty("MAX_DAILY_GEMINI_CALLS") || CONFIG.DEFAULT_MAX_DAILY_GEMINI_CALLS, 10);

      if (dailyCalls >= maxDaily) {
        return { allowed: false, reason: "daily_limit_reached" };
      }

      var pricing = getPricingForDate(date);
      var worstCaseMilli = this.calculateCostMilli(
        CONFIG.WORST_CASE_INPUT_TOKENS,
        CONFIG.MAX_OUTPUT_TOKENS,
        0,
        pricing
      );

      var currentSpendMilli = parseInt(props.getProperty("GEMINI_SPEND_INR_MILLI") || "0", 10);
      var maxSpendInr = parseFloat(props.getProperty("MAX_TOTAL_SPEND_INR") || CONFIG.DEFAULT_MAX_TOTAL_SPEND_INR);
      var maxSpendMilli = Math.round(maxSpendInr * 1000);

      if (currentSpendMilli + worstCaseMilli > maxSpendMilli) {
        return { allowed: false, reason: "spend_limit_reached" };
      }

      // Reserve
      props.setProperty(todayKey, String(dailyCalls + 1));
      props.setProperty("GEMINI_SPEND_INR_MILLI", String(currentSpendMilli + worstCaseMilli));

      return {
        allowed: true,
        reservation: {
          reservedMilli: worstCaseMilli,
          todayKey: todayKey,
          pricing: pricing
        }
      };
    } finally {
      if (hasLock) {
        lock.releaseLock();
      }
    }
  },

  /**
   * Reconciles actual token spend or refunds reservation on error.
   * @param {object} reservation
   * @param {{input: number, output: number, thinking?: number}|null} actualTokens
   * @param {boolean} isError
   */
  reconcileSpend: function(reservation, actualTokens, isError) {
    if (!reservation) return;

    var lock = LockService.getScriptLock();
    var hasLock = false;
    try {
      hasLock = lock.tryLock(CONFIG.LOCK_TIMEOUT_MS);
    } catch (e) {
      hasLock = false;
    }

    if (!hasLock) return;

    try {
      var props = PropertiesService.getScriptProperties();
      var currentSpendMilli = parseInt(props.getProperty("GEMINI_SPEND_INR_MILLI") || "0", 10);

      if (isError || !actualTokens) {
        // Refund full reservation
        var refunded = Math.max(0, currentSpendMilli - reservation.reservedMilli);
        props.setProperty("GEMINI_SPEND_INR_MILLI", String(refunded));
      } else {
        var actualMilli = this.calculateCostMilli(
          actualTokens.input,
          actualTokens.output,
          actualTokens.thinking,
          reservation.pricing
        );
        var reconciled = Math.max(0, currentSpendMilli - reservation.reservedMilli + actualMilli);
        props.setProperty("GEMINI_SPEND_INR_MILLI", String(reconciled));
      }
    } finally {
      if (hasLock) {
        lock.releaseLock();
      }
    }
  }
};
