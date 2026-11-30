import { MODEL_ID, SAFETY_SETTINGS, PROVIDER_TIMEOUT_MS } from './aiConfig.mjs';
import { InvalidOutput } from './aiSchema.mjs';

function scrubText(value, key, max = 300) {
  let text = typeof value === 'string' ? value : '';
  // key may be one key or a list (primary and fallback); every one is scrubbed.
  for (const k of [].concat(key)) if (typeof k === 'string' && k) text = text.split(k).join('[REDACTED]');
  return text.replace(/AIza[\w-]+/g, '[REDACTED]').replace(/(key|x-goog-api-key|api_key)([=:]\s*)[^\s&,"']+/gi, '$1$2[REDACTED]').slice(0, max);
}
// Non-secret parts of a Google error body, whitelisted field by field: HTTP status,
// error.status, error.message, and per-detail QuotaFailure violations, RetryInfo and
// ErrorInfo. Anything else keeps only its type name. Shapes per google.rpc error_details:
// https://github.com/googleapis/googleapis/blob/master/google/rpc/error_details.proto
export function sanitiseProviderErrorDetail(data, { key, status = null } = {}) {
  const s = (value, max) => scrubText(value, key, max);
  const strings = (object, limit = 8) => Object.fromEntries(Object.entries(object && typeof object === 'object' && !Array.isArray(object) ? object : {})
    .filter(([, v]) => ['string', 'number'].includes(typeof v)).slice(0, limit).map(([k, v]) => [s(k, 80), s(String(v), 120)]));
  const detail = part => {
    const full = typeof part?.['@type'] === 'string' ? part['@type'] : '';
    const type = s(full.split('.').pop(), 40);
    if (type === 'QuotaFailure') return { type, violations: (Array.isArray(part.violations) ? part.violations : []).slice(0, 10).map(v => ({
      ...(typeof v?.quotaMetric === 'string' ? { quotaMetric: s(v.quotaMetric, 200) } : {}),
      ...(typeof v?.quotaId === 'string' ? { quotaId: s(v.quotaId, 200) } : {}),
      ...(v?.quotaDimensions ? { quotaDimensions: strings(v.quotaDimensions) } : {}),
      ...(['string', 'number'].includes(typeof v?.quotaValue) ? { quotaValue: s(String(v.quotaValue), 40) } : {}),
      ...(typeof v?.subject === 'string' ? { subject: s(v.subject, 200) } : {}),
      ...(typeof v?.description === 'string' ? { description: s(v.description, 200) } : {}) })) };
    if (type === 'RetryInfo') return { type, retryDelay: typeof part.retryDelay === 'string' && /^\d+(?:\.\d{1,9})?s$/.test(part.retryDelay) ? part.retryDelay : null };
    if (type === 'ErrorInfo') return { type, reason: s(part.reason, 100), domain: s(part.domain, 100), metadata: strings(part.metadata) };
    return { type };
  };
  const error = data?.error;
  return { httpStatus: Number.isInteger(status) ? status : null,
    status: typeof error?.status === 'string' ? s(error.status, 60) : null,
    message: typeof error?.message === 'string' ? s(error.message) : null,
    details: (Array.isArray(error?.details) ? error.details : []).slice(0, 8).map(detail) };
}
// Only bounded, scrubbed diagnostic fields may cross the provider boundary.
export function sanitiseProviderError(error, { key, status = null } = {}) {
  const scrub = value => scrubText(value, key);
  return { status: Number.isInteger(status ?? error?.status) ? (status ?? error.status) : null,
    error: { status: typeof error?.error?.status === 'string' ? scrub(error.error.status) : null },
    message: scrub(error?.error?.message ?? error?.message ?? 'Provider unavailable') };
}
export class ProviderError extends Error {
  constructor(diagnostic, detail = null) { super(diagnostic.message); this.name = 'ProviderError'; this.status = diagnostic.status; this.error = diagnostic.error; this.detail = detail; }
}

// Billing FAQ explicitly names 400/500; overload 429/503 is owner-authorised.
// Source: https://ai.google.dev/gemini-api/docs/billing#am-i-charged-for-failed-requests
// 402 (prepaid credits depleted, owner decision 2026-11-02): the request is refused, not served.
export const isUnbilledStatus = status => [400,402,429,500,503].includes(status);
// Keys that returned 402 in this warm Function instance. Module state on purpose: the
// Functions build a new provider per request. Never logged or returned.
const depletedKeys = new Set();
const shouldFailOver = error => error?.status === 402 || (error?.status === 429 && error?.error?.status === 'RESOURCE_EXHAUSTED');
function retryDelay(data) {
  const value=data?.error?.details?.find(d=>d?.['@type']==='type.googleapis.com/google.rpc.RetryInfo')?.retryDelay;
  if(typeof value!=='string' || !/^\d+(?:\.\d{1,9})?s$/.test(value))return null;
  const ms=Number(value.slice(0,-1))*1000;
  return Number.isFinite(ms)?ms:null;
}
export class SafetyBlock extends Error {
  constructor() { super('Provider safety block'); this.name='SafetyBlock'; }
}
function invalidEnvelope(problem) {
  const error=new InvalidOutput();error.diagnosis={stage:'provider_envelope',problem};return error;
}

// Native REST fields and auth: https://ai.google.dev/api/generate-content
// Keep the key in a header, never in the URL or prompt. No tools/grounding/redirects.
export function createGemini({ key = process.env.GEMINI_API_KEY, fallbackKey = process.env.GEMINI_API_KEY_FALLBACK, fetchImpl = fetch,
  now = Date.now, random = Math.random, minGapMs = 0, onSend = () => {}, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  if(!Number.isFinite(minGapMs)||minGapMs<0)throw Error('Invalid minimum gap');
  let lastSend=null;
  const keys = [...new Set([key, fallbackKey].filter(k => typeof k === 'string' && k))];
  const send = async (body, key, { signal, onStarted = () => {}, onUsage = () => {}, onResponse = () => {}, onUnbilled = () => {}, onMetadata = () => {}, onProviderError = () => {} } = {}) => {
    if (!key) throw new Error('Provider unavailable');
    const secrets = keys;
    const serialized = JSON.stringify({...body,safetySettings:SAFETY_SETTINGS});
    onStarted();
    lastSend=now();onSend();
    let response;
    try { response = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL_ID}:generateContent`, {
      method: 'POST', redirect: 'error', signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: serialized
    }); } catch (error) { throw new ProviderError(sanitiseProviderError(error, {key: secrets})); }
    onResponse(response.status);
    if (isUnbilledStatus(response.status)) onUnbilled();
    const reader = response.body?.getReader();
    if (!reader) {
      if (!response.ok) throw new ProviderError(sanitiseProviderError({}, {key: secrets, status: response.status}));
      throw invalidEnvelope('missing_body');
    }
    const chunks = []; let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 65536) { await reader.cancel();
          if (!response.ok) throw new ProviderError(sanitiseProviderError({}, {key: secrets, status: response.status}));
          throw invalidEnvelope('oversized_body');
        }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    let data;
    try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch {
      if (!response.ok) throw new ProviderError(sanitiseProviderError({}, {key: secrets, status: response.status}));
      throw invalidEnvelope('malformed_json');
    }
    const candidate = data.candidates?.[0];
    // Bounded response metadata only; no candidate text or provider message.
    // Source: https://ai.google.dev/api/generate-content#generatecontentresponse
    const modelVersion=typeof data.modelVersion==='string' && /^[a-zA-Z0-9._:-]{1,100}$/.test(data.modelVersion)?data.modelVersion:null;
    onMetadata({modelVersion});
    const usage = data.usageMetadata;
    if (response.ok && usage && [usage.promptTokenCount, usage.candidatesTokenCount, usage.thoughtsTokenCount ?? 0]
      .every((n) => Number.isSafeInteger(n) && n >= 0)) {
      onUsage(usage.promptTokenCount, usage.candidatesTokenCount + (usage.thoughtsTokenCount || 0));
    }
    if (!response.ok) {
      const detail=sanitiseProviderErrorDetail(data,{key: secrets,status:response.status});
      const error=new ProviderError(sanitiseProviderError(data, {key: secrets, status: response.status}),detail);
      error.retryDelayMs=retryDelay(data);onProviderError(detail);throw error;
    }
    const parts = candidate?.content?.parts;
    if(data.promptFeedback?.blockReason || !candidate || ['SAFETY','BLOCKLIST','PROHIBITED_CONTENT','SPII'].includes(candidate.finishReason) ||
       !Array.isArray(parts) || !parts.some(part=>!part.thought && typeof part.text==='string' && part.text.trim())) throw new SafetyBlock();
    if (candidate?.finishReason !== 'STOP' || !Array.isArray(parts) || !usage ||
        ![usage.promptTokenCount, usage.candidatesTokenCount, usage.thoughtsTokenCount ?? 0].every((n) => Number.isSafeInteger(n) && n >= 0)) {
      const error = new InvalidOutput();
      error.diagnosis = { stage: 'provider_envelope', finishReason: ['STOP','MAX_TOKENS','SAFETY','RECITATION','OTHER'].includes(candidate?.finishReason) ? candidate.finishReason : 'unknown', usagePresent: !!usage };
      throw error;
    }
    const text = parts.filter((part) => !part.thought && typeof part.text === 'string').map((part) => part.text).join('');
    if (!text || text.length > 20000) throw invalidEnvelope('missing_or_oversized_text');
    return { output: text, tokensIn: usage.promptTokenCount,
      tokensOut: usage.candidatesTokenCount + (usage.thoughtsTokenCount || 0) };
  };
  // https://ai.google.dev/gemini-api/docs/troubleshooting — project policy is
  // stricter than the SDK defaults: exactly one retry, within the same deadline.
  // Key failover (owner decision 2026-11-02): a 402, or a 429 RESOURCE_EXHAUSTED, on the current
  // key resends the same body once on the other, non-depleted key. That resend IS the call's one
  // retry: same onRetry reservation, same signal and deadline, at most two sends per call. With no
  // usable other key, the original 429/503 retry below runs unchanged. Only a 402 marks a key depleted.
  const provider = async (body, options = {}) => {
    const deadline = options.deadline ?? now() + PROVIDER_TIMEOUT_MS;
    const current = keys.find(k => !depletedKeys.has(k)) ?? keys[0];
    const attempt = async k => {
      try { return await send(body, k, options); }
      catch (error) { if (error?.status === 402 && k) depletedKeys.add(k); throw error; }
    };
    try { return await attempt(current); }
    catch (error) {
      const other = keys.find(k => k !== current && !depletedKeys.has(k));
      if (other && shouldFailOver(error)) {
        if (options.signal?.aborted || deadline - now() < 5000) throw error;
        if (options.onRetry && await options.onRetry(error.status) === false) throw error;
        const gap = lastSend===null?0:lastSend+minGapMs-now();
        if (gap > 0) await sleep(gap);
        if (options.signal?.aborted || deadline - now() < 5000) throw error;
        return attempt(other);
      }
      // RetryInfo is a minimum, not permission to retry sooner. Too-long delays
      // are capped by refusing the retry within the unchanged deadline.
      // Source: https://cloud.google.com/php/docs/reference/common-protos/latest/Rpc.RetryInfo
      const delay = Math.max(error.retryDelayMs ?? 0, 750 + Math.floor(random() * 501), lastSend===null?0:lastSend+minGapMs-now());
      if (![429, 503].includes(error.status) || options.signal?.aborted || deadline - now() - delay < 5000) throw error;
      await sleep(delay);
      if (options.signal?.aborted || deadline - now() < 5000) throw error;
      if (options.onRetry && await options.onRetry(error.status) === false) throw error;
      if (options.signal?.aborted || deadline - now() < 5000) throw error;
      return attempt(current);
    }
  };
  // The native adapter marks the actual send, after configuration/serialization.
  provider.tracksSend = true;
  return provider;
}

// Runtime audit shares the eval ledger's bounded metadata fields. No model text.
export function createResponseAudit({phase,log}) {
  const responses=[];let current;
  return {
    started(){current={event:'ai_response_audit',phase,modelVersion:null,tokensIn:null,tokensOut:null,retries:responses.length,validatorCheck:null,validatorPath:null,status:null};responses.push(current);},
    metadata(value){if(current)current.modelVersion=value.modelVersion;},
    response(status){if(current)current.status=status;},
    usage(input,output){if(current){current.tokensIn=input;current.tokensOut=output;}},
    rejected(error){if(current && error.diagnosis?.check){current.validatorCheck=error.diagnosis.check;current.validatorPath=error.diagnosis.path;if(error.diagnosis.rule)current.validatorRule=error.diagnosis.rule;}},
    flush(){for(const response of responses)log(response);}
  };
}

export class ProviderTimeout extends Error {
  constructor() { super('Provider timeout'); this.name = 'ProviderTimeout'; }
}
// Race as well as abort: a broken provider mock/transport may ignore the signal.
export async function boundedProvider(provider, body, timeoutMs, { onStarted = () => {}, onUsage = () => {}, onRetry, onResponse, onUnbilled, onMetadata } = {}) {
  const controller = new AbortController();
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => { controller.abort(); reject(new ProviderTimeout()); }, timeoutMs);
  });
  let active = true;
  try { return await Promise.race([Promise.resolve().then(() => {
    if (!provider.tracksSend) onStarted();
    return provider(body, { signal: controller.signal, deadline: Date.now() + timeoutMs, onStarted: (...args) => { if (active) onStarted(...args); }, onRetry, onResponse: (...args) => { if (active) onResponse?.(...args); },
      onMetadata: (...args) => { if (active) onMetadata?.(...args); },
      onUnbilled: (...args) => { if (active) onUnbilled?.(...args); },
      onUsage: (...args) => { if (active) onUsage(...args); } });
  }), deadline]); }
  finally { active = false; clearTimeout(timer); }
}
