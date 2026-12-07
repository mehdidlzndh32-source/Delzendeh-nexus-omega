export type DecisionDomain = 'fx_hedge'|'pricing'|'procurement'|'payment_authorization'|'contract_generation'|'iot_action'|'fraud_block'|'tax_routing';
export type RiskTier = 'low'|'medium'|'high'|'critical';
export type DecisionOutcome = 'executed'|'proposed'|'approved'|'rejected'|'reverted'|'blocked_by_policy';
export type Region = 'EU'|'KSA'|'IR';
export interface DecisionEvent {
  event_id: string; // ULID
  parent_event_id?: string;
  correlation_id: string;
  actor: { type:'agent'|'human'|'system'; id:string; model_version?:string };
  domain: DecisionDomain;
  intent: string;
  risk_tier: RiskTier;
  inputs: { snapshot_hash:string; sources:string[]; confidence:number };
  policy: { policy_id:string; policy_version:string; limits_checked:Array<{name:string;limit:number;observed:number;passed:boolean}> };
  outcome: DecisionOutcome;
  rationale: string;
  counterfactual?: string;
  hitl?: { required:boolean; approver_id?:string; approved_at?:string; channel?:'dashboard'|'mobile'|'api'; note?:string };
  effect?: { amount?:number; currency?:string; target_resource:string; reversible:boolean; reversal_deadline?:string };
  created_at:string;
  executed_at?:string;
  reverted_at?:string;
}
export interface PolicyRequest {
  domain:DecisionDomain; actor_id:string; intent:string;
  proposed_action:{amount?:number;amount_usd?:number;currency?:string;target_resource:string};
  confidence?:number;
  context:{tenant_id:string;region:Region;current_utc:string;actor_authorized:boolean;daily_fx_volume_usd?:number;token_issued_at?:string;token_expires_at?:string;merchant_whitelisted?:boolean;jurisdiction_status?:'allowed'|'review'|'blocked'};
}
export interface PolicyDecision { allowed:boolean; execution_authorized:false; risk_tier:RiskTier; hitl_required:boolean; hitl_deadline?:string; conditions:Array<{name:string;rule:string}>; policy_id:string; policy_version:string; reasons:string[]; blocked_by?:string; limits_checked:Array<{name:string;limit:number;observed:number;passed:boolean}> }
export function evaluatePolicy(request:PolicyRequest):PolicyDecision;
export function buildDecisionEvent(input:{event_id:string;correlation_id:string;actor:DecisionEvent['actor'];domain:DecisionDomain;intent:string;inputs:DecisionEvent['inputs'];request:PolicyRequest;decision:PolicyDecision;rationale?:string;counterfactual?:string;parent_event_id?:string;created_at:string}):DecisionEvent;
