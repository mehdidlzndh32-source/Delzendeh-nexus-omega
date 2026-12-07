export const DECISION_DOMAINS = Object.freeze(['fx_hedge','pricing','procurement','payment_authorization','contract_generation','iot_action','fraud_block','tax_routing']);
export const RISK_TIERS = Object.freeze(['low','medium','high','critical']);
export const DECISION_OUTCOMES = Object.freeze(['executed','proposed','approved','rejected','reverted','blocked_by_policy']);

const MAX_INTENT_LENGTH = 2000;
const REGION_ALLOWLIST = new Set(['EU','KSA','IR']);
const POLICY_VERSION = '1.0.0';

/**
 * Pure, deterministic, fail-closed policy evaluation.
 * `allowed` means an action may be recorded as a proposal only. This module
 * never authorizes or invokes an executor, payment rail, agent tool, or device.
 */
export function evaluatePolicy(request) {
  const reasons = [];
  const conditions = [];
  const limitsChecked = [];
  const block = (policyId, reason, riskTier = 'critical') => ({
    allowed: false, execution_authorized: false, risk_tier: riskTier,
    hitl_required: true, conditions, policy_id: policyId,
    policy_version: POLICY_VERSION, reasons: [...reasons, reason], blocked_by: policyId,
    limits_checked
  });

  if (!request || typeof request !== 'object') return block('POL-BASE-001','درخواست سیاست نامعتبر است.');
  const { domain, actor_id: actorId, intent, proposed_action: action, context } = request;
  if (!DECISION_DOMAINS.includes(domain)) return block('POL-BASE-001','دامنه تصمیم پشتیبانی نمی‌شود.');
  if (typeof actorId !== 'string' || actorId.length < 1 || actorId.length > 160) return block('POL-BASE-001','شناسه عامل نامعتبر است.');
  if (typeof intent !== 'string' || !intent.trim() || intent.length > MAX_INTENT_LENGTH) return block('POL-BASE-001','قصد تصمیم نامعتبر است.');
  if (!action || typeof action !== 'object' || typeof action.target_resource !== 'string' || !action.target_resource.trim() || action.target_resource.length > 240) return block('POL-BASE-001','منبع هدف نامعتبر است.');
  if (!context || typeof context !== 'object' || typeof context.tenant_id !== 'string' || !context.tenant_id || !REGION_ALLOWLIST.has(context.region)) return block('POL-BASE-001','زمینه سازمان یا منطقه نامعتبر است.');
  const nowMs = Date.parse(context.current_utc);
  if (!Number.isFinite(nowMs) || !context.current_utc.endsWith('Z')) return block('POL-BASE-001','زمان باید ISO-8601 و UTC باشد.');
  if (context.actor_authorized !== true) return block('POL-BASE-002','اختیار عامل از منبع معتبر تأیید نشده است.');

  const requireHuman = (name, rule) => {
    conditions.push({ name, rule });
    reasons.push(rule);
  };
  const checkLimit = (name, limit, observed, passed) => {
    limitsChecked.push({ name, limit, observed, passed });
    if (!passed) reasons.push(`حد ${name} نقض شده است.`);
    return passed;
  };
  const policy = (id, tier, required, extra = {}) => ({
    allowed: true, execution_authorized: false, risk_tier: tier,
    hitl_required: required, conditions, policy_id: id,
    policy_version: POLICY_VERSION, reasons: reasons.length ? reasons : ['درخواست فقط برای ثبت پیشنهاد سیاستی مجاز است؛ اجرا مجاز نیست.'],
    limits_checked, ...extra
  });

  switch (domain) {
    case 'fx_hedge': {
      const usdNotional = Number(action.amount_usd);
      const dailyVolume = Number(context.daily_fx_volume_usd);
      if (!Number.isFinite(usdNotional) || usdNotional <= 0 || !Number.isFinite(dailyVolume) || dailyVolume < 0) return block('POL-FX-003','مبلغ معادل USD یا حجم روزانه معتبر نیست.');
      const projected = dailyVolume + usdNotional;
      if (!checkLimit('daily_fx_volume_usd',100000,projected,projected <= 100000)) return block('POL-FX-003','سقف حجم روزانه FX نقض می‌شود.');
      if (usdNotional > 250000) requireHuman('fx_large_notional','مبلغ بیش از 250,000 USD است؛ بررسی و تأیید مالک الزامی است.');
      // Conservative conflict handling: the example's 100k daily cap is stricter
      // than its >250k HITL threshold. The hard cap takes precedence.
      return policy('POL-FX-001',usdNotional > 250000 ? 'high' : 'high',usdNotional > 250000,{ hitl_deadline: usdNotional > 250000 ? new Date(nowMs + 4*60*60*1000).toISOString() : undefined });
    }
    case 'payment_authorization': {
      const issued = Date.parse(context.token_issued_at);
      const expires = Date.parse(context.token_expires_at);
      if (!Number.isFinite(issued) || !Number.isFinite(expires) || expires <= issued) return block('POL-PAY-002','زمان اعتبار توکن پرداخت موجود یا معتبر نیست.');
      const age = nowMs - issued;
      const validity = expires - issued;
      const tokenFresh = age >= 0 && age < validity && nowMs < expires;
      if (!checkLimit('payment_token_freshness_ms',validity,age,tokenFresh)) return block('POL-PAY-002','توکن پرداخت منقضی یا هنوز معتبر نشده است؛ تلاش مجدد خودکار ممنوع است.');
      if (context.merchant_whitelisted !== true) {
        if (context.merchant_whitelisted !== false) return block('POL-PAY-005','وضعیت فهرست مجاز پذیرنده تأیید نشده است.');
        requireHuman('merchant_whitelist','پذیرنده در فهرست مجاز نیست؛ مسدودسازی یا هر تصمیم مالی نیازمند بررسی انسانی است.');
      }
      if (!Number.isFinite(Number(action.amount)) || Number(action.amount) <= 0 || typeof action.currency !== 'string' || !/^[A-Z]{3}$/.test(action.currency)) return block('POL-PAY-001','مبلغ یا ارز پرداخت معتبر نیست.');
      requireHuman('payment_authorization','تمام مجوزهای پرداخت این نسخه نیازمند تأیید انسانی هستند؛ هیچ پرداختی اجرا نمی‌شود.');
      return policy('POL-PAY-002','critical',true);
    }
    case 'contract_generation': {
      if (!['allowed','review','blocked'].includes(context.jurisdiction_status)) return block('POL-CONTRACT-001','وضعیت حوزه قضایی از منبع حقوقی معتبر مشخص نشده است.');
      if (context.jurisdiction_status === 'blocked') return block('POL-CONTRACT-001','حوزه قضایی برای تولید یا پردازش قرارداد مسدود شده؛ بررسی حقوقی لازم است.');
      requireHuman('legal_review','تولید قرارداد پرریسک است و نیازمند بررسی حقوقی انسانی است.');
      return policy('POL-CONTRACT-001','critical',true);
    }
    case 'tax_routing':
      requireHuman('tax_legal_review','هر پیشنهاد مالیاتی/گمرکی فقط پیش‌نویس است و بررسی متخصص محلی می‌خواهد.');
      return policy('POL-TAX-001','high',true);
    case 'iot_action':
      // No live device actuation is enabled by this generic platform.
      return block('POL-IOT-001','کنترل زنده تجهیزات خارج از محدوده است؛ فقط گزارش یا شبیه‌سازی مجاز است.','critical');
    case 'fraud_block': {
      const confidence = Number(request.confidence);
      if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) return block('POL-FRAUD-001','امتیاز اطمینان معتبر نیست.');
      requireHuman('adverse_fraud_action','اقدام منفی علیه طرف معامله در این نسخه هرگز خودکار نیست و نیازمند بررسی انسانی است.');
      return policy('POL-FRAUD-001','high',true);
    }
    case 'pricing':
      requireHuman('pricing_approval','قیمت فقط به‌صورت پیشنهاد ثبت می‌شود؛ انتشار قیمت نیازمند تأیید مالک است.');
      return policy('POL-PRICE-001','medium',true);
    case 'procurement':
      requireHuman('procurement_approval','خرید یا سفارش خودکار غیرفعال است؛ پیش‌نویس نیازمند تأیید انسانی است.');
      return policy('POL-PROC-001','high',true);
    default:
      return block('POL-BASE-001','قانون امنی برای این دامنه تعریف نشده است.');
  }
}

/** Build a canonical event envelope from policy output; persistence belongs to a trusted backend. */
export function buildDecisionEvent({ event_id, correlation_id, actor, domain, intent, inputs, request, decision, rationale, counterfactual, parent_event_id, created_at }) {
  if (!decision || !request) throw new TypeError('request and evaluated decision are required');
  const outcome = decision.allowed ? 'proposed' : 'blocked_by_policy';
  return {
    event_id, ...(parent_event_id ? { parent_event_id } : {}), correlation_id,
    actor, domain, intent, risk_tier: decision.risk_tier,
    inputs, policy: { policy_id: decision.policy_id, policy_version: decision.policy_version, limits_checked: decision.limits_checked },
    outcome,
    rationale: rationale || decision.reasons.join(' '),
    ...(counterfactual ? { counterfactual } : {}),
    hitl: { required: decision.hitl_required, channel: decision.hitl_required ? 'dashboard' : undefined },
    effect: { ...(request.proposed_action.amount != null ? { amount: request.proposed_action.amount } : {}), ...(request.proposed_action.currency ? { currency: request.proposed_action.currency } : {}), target_resource: request.proposed_action.target_resource, reversible: false },
    created_at
  };
}
