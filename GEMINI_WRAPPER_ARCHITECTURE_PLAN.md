# Pan-India Skill Compass — Gemini 3.8 Flash AI Wrapper Architecture Plan
## Status: APPROVED & FROZEN (Hybrid "Ambiguity Trigger" Architecture)
**Approval Date:** September 24, 2026  
**Core Model:** Google Gemini 3.8 Flash (High-Reasoning Tier)  
**Initiative:** National Skill Compass by BVM Holy Cross College, Cherpunkal  
**Budget Constraint:** ₹600–700 INR hard expenditure cap for 5,000 to 10,000 students  

---

## 1. Executive Summary & Reasoning Justification

### The Core Problem: Why Lite Models Fail for Career Guidance
Lighter models (such as Gemini 3.1 Flash-Lite or 3.5 Flash-Lite) are effective for classification and short text extraction, but produce generic, corporate "template" advice when asked to resolve subtle academic dilemmas. In higher education, students struggle with **sister-course distinctions**:
- *B.Sc AI & Machine Learning* vs *BCA Software Development*
- *B.A Animation & VFX* vs *B.A Visual Communication*
- *BBA Management* vs *B.Com Corporate Finance & Taxation*
- *B.Sc Clinical Nutrition* vs *MBBS / Allied Health*

**Gemini 3.8 Flash** provides deep contextual reasoning with an internal thinking process to interpret conflicting student scenario dilemmas and produce high-conviction, empathetic counselor narratives.

---

## 2. Pricing Reality Check & Currency Verification

Verified against official Google Cloud Gemini API rate cards and forex exchange markets (September 2026):

### Current Market Benchmarks:
* **USD to INR Exchange Rate:** ~**₹95.50 to ₹96.00 INR per USD**.
* **Statutory Taxes & Forex Fees:** Indian credit cards paying Google Cloud US incur **18% GST** plus **~3.5% foreign transaction fee** (~21.5% overhead on billed USD).
* **Gemini 3.8 Flash Official Pricing:**
  * **2026 Promotional Rate (through Dec 31, 2026):** **$0.75** / 1M input tokens | **$3.75** / 1M output tokens
  * **2027 Standard Rate (starting Jan 1, 2027):** **$1.50** / 1M input tokens | **$7.50** / 1M output tokens
  * *Note:* Internal thinking/reasoning tokens are billed as **output tokens** ($3.75/1M).

### The Math: Why a Blanket AI Call Blows the ₹650 Budget:
If all 28 courses are dumped into every prompt for 5,000 students (~11,000 input / 1,500 output tokens):
$$\text{Cost} = (55\text{M} \times \$0.75) + (7.5\text{M} \times \$3.75) = \$41.25 + \$28.12 = \$69.38 \approx \mathbf{₹6,590\text{ INR}}$$
*A blanket, unoptimized Gemini 3.8 Flash call costs 10× your ₹650 cap.*

---

## 3. The Approved Solution: The "Ambiguity Trigger" Hybrid Architecture

To guarantee **Gemini 3.8 Flash reasoning** while strictly respecting the **₹600–700 budget cap**, the system uses a **Two-Tier Smart Funnel**:

```mermaid
flowchart TD
    A["Student Submits 28-Course Assessment"] --> B["Client-Side JS Engine (0.005s)"]
    B --> C{"Check Score Spread<br/>Top 1 vs Top 2"}
    
    C -->|Spread > 15%<br/>Clear Decisive Winner<br/>~65% of Students| D["Tier 1: Instant Deterministic Report<br/>• Full 28-course ranking<br/>• 2030 Career Crystal Ball<br/>• Top National Colleges & Entrance Exams<br/>• BVM Spotlight Badge (if applicable)<br/>💰 Cost: ₹0.00"]
    
    C -->|Spread <= 15%<br/>Conflicted / Ambiguous Tie<br/>~35% of Students| E["Tier 2: Gemini 3.8 Flash Deep Reasoning<br/>• Send Trimmed Context (Top 3 courses + Dilemmas)<br/>• Model analyzes conflict & writes tie-breaker<br/>• Custom Counselor Verdict returned<br/>💰 Cost: ₹0.25 / student"]
    
    D --> F["Log to Google Sheet Webhook"]
    E --> F
```

### Tier 1: Decisive Matches (~65% of Students, ~3,250 of 5,000)
- **Condition:** Top course lead is $>15\%$ over the runner-up (e.g., AI/ML 88%, BCA 65%, others <40%).
- **Execution:** The student has an unambiguous calling. The client-side JavaScript engine instantly renders their Career Crystal Ball, roadmaps, and college guide in 5 milliseconds.
- **AI Calls Used:** **0** | **Cost: ₹0.00**.

### Tier 2: The "Ambiguity Trigger" (~35% of Students, ~1,750 of 5,000)
- **Condition:** Top 2 or Top 3 courses are separated by $\le 15\%$ (e.g., AI/ML 72% vs Cyber Forensics 70% vs BCA 68%), indicating a genuine career dilemma.
- **Execution:** Google Apps Script invokes **Gemini 3.8 Flash**.
- **Trimmed Prompt Design:** The client does **NOT** send all 28 courses. It sends:
  - Student stream & top 3 strengths
  - Top 3 candidate course profiles only
  - Answers to the 6 pinpoint scenario dilemmas
  - *Payload size:* ~**1,200 input tokens** | ~**400 output tokens**

#### Tier 2 Cost Calculation (1,750 Students on Gemini 3.8 Flash):
* **Input Tokens:** $1,750 \times 1,200 = 2,100,000 \text{ tokens} \times \$0.75/\text{1M} = \mathbf{\$1.58}$
* **Output Tokens:** $1,750 \times 400 = 700,000 \text{ tokens} \times \$3.75/\text{1M} = \mathbf{\$2.63}$
* **Subtotal USD:** $\$1.58 + \$2.63 = \mathbf{\$4.21\text{ USD}}$
* **Subtotal INR (@ ₹95.5):** $\$4.21 \times 95.5 = \mathbf{₹402\text{ INR}}$
* **With 18% GST + 3.5% Card Markup:** $₹402 \times 1.215 = \mathbf{₹488\text{ INR}}$

> **Result:** Every student who genuinely needs deep reasoning gets **Gemini 3.8 Flash**, while the total project spend stays at **~₹490 INR**, safely under the **₹650–700 budget ceiling**!

---

## 4. Google AI Studio Free Tier Fallback Strategy

Google AI Studio provides **1,500 free requests per day** on Gemini Flash models.
- School campaigns across Kerala are distributed over **3 to 5 days** as admissions teams visit school after school.
- If daily volume is under 1,500 requests/day, **100% of evaluations cost ₹0.00**.
- The paid billing tier serves solely as an automated overflow safety buffer for single-day traffic spikes.

---

## 5. Director's ROI Perspective (Full-Pass Alternative)

If the Director requests that **all 5,000 students** receive a Gemini 3.8 Flash counselor report regardless of score spread:
* Using the **Trimmed Prompt** (Top 3 candidates only: ~1,500 in / ~400 out):
  * Total USD for 5,000 students: **~$13.12 USD**
  * Total INR (@ ₹95.5 + taxes): **~₹1,520 INR**
* **The Business Argument for the Director:**
  * **₹1,520 INR for 5,000 students = ~30 paise (₹0.30) per lead.**
  * Industry-standard Meta/Google lead generation for Kerala colleges costs **₹50 to ₹150 per verified student lead**.
  * Enrolling even **one single student** from 5,000 leads (annual fee ₹35,000–50,000) yields a **3,000% return on investment**.

---

## 6. The 4-Layer Spending Shield

To protect against unexpected surges, accidental loops, or key leaks:

```
[Layer 1: Google Cloud Daily Quota]
   ↳ Hard cap: 2,000 API requests/day in Google Cloud Console.

[Layer 2: Google Cloud Billing Budget Alert]
   ↳ Hard alert at ₹600 INR with email notifications at 50%, 80%, and 100%.

[Layer 3: API Key Scoping]
   ↳ Key restricted strictly to "Generative Language API" — cannot access Compute, BigQuery, or Storage.

[Layer 4: Apps Script Circuit Breaker]
   ↳ MAX_ALLOWED_EVALUATIONS = 5500 hard limit in script properties.
```

---

## 7. Apps Script Implementation: Ambiguity Trigger Logic

```javascript
/**
 * Evaluates whether a student needs deep Gemini 3.8 Flash reasoning.
 * @param {Array<{id: string, name: string, score: number}>} rankedCourses
 * @return {boolean} true if top courses are within 15% spread
 */
function shouldTriggerDeepReasoning(rankedCourses) {
  if (!rankedCourses || rankedCourses.length < 2) return false;
  
  var topScore = rankedCourses[0].score;
  var runnerUpScore = rankedCourses[1].score;
  var spread = topScore - runnerUpScore;
  
  // Ambiguity condition: spread <= 15% indicates a close dilemma
  return spread <= 15;
}

/**
 * Calls Gemini 3.8 Flash with a lean, high-reasoning prompt.
 */
function callGemini38Counselor(studentData, top3Courses) {
  var apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  var circuitBreakerCount = parseInt(PropertiesService.getScriptProperties().getProperty("EVAL_COUNT") || "0");
  
  // Circuit breaker check (5,500 hard cap)
  if (circuitBreakerCount >= 5500) {
    return { error: "Circuit breaker limit reached. Falling back to deterministic report." };
  }

  var url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=" + apiKey;
  
  var prompt = "You are the Senior Career Counselor at BVM Holy Cross College (bvmcollege.com).\n" +
    "A 12th-grade student is experiencing an academic dilemma between their top 3 matched fields:\n" +
    JSON.stringify(top3Courses) + "\n\n" +
    "Student Scenario Choices:\n" + JSON.stringify(studentData.scenarioAnswers) + "\n\n" +
    "Task: In 120-150 words, provide an empathetic, decisive tie-breaker explaining why their specific choices point toward one primary degree over the other two. " +
    "Be objective. If a BVM course aligns, mention BVM Holy Cross College as a premier option in Kerala; otherwise recommend the best national path.";

  var payload = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 400
    }
  };

  var options = {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);
  PropertiesService.getScriptProperties().setProperty("EVAL_COUNT", (circuitBreakerCount + 1).toString());
  
  var json = JSON.parse(response.getContentText());
  return json.candidates[0].content.parts[0].text;
}
```

---

## 8. Summary of Parameters

| Parameter | Specification |
|---|---|
| **Model** | `gemini-3.8-flash` |
| **Architecture** | Hybrid (Client JS Deterministic + Ambiguity Trigger for Gemini 3.8 Flash) |
| **Ambiguity Threshold** | $\le 15\%$ score delta between Top 1 and Top 2 courses |
| **Prompt Size** | ~1,200 input tokens / ~400 output tokens (Trimmed to Top 3 candidates) |
| **Target Scale** | 5,000 students (~1,750 AI evaluations) |
| **Estimated Net Spend** | **~₹480–530 INR** (including 18% GST & Forex fees) |
| **Hard Budget Cap** | **₹600–650 INR** |
| **Circuit Breaker Ceiling** | **5,500 total calls** |
