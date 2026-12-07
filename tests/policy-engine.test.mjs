import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePolicy, buildDecisionEvent } from '../policy-engine.mjs';

const now = '2026-12-07T09:14:22.000Z';
function request(domain, extra = {}) {
  return {
    domain, actor_id:'agent-test-v1', intent:'Create a bounded test proposal',
    proposed_action:{ amount:40000, amount_usd:40000, currency:'USD', target_resource:'treasury:demo' },
    confidence:.72,
    context:{ tenant_id:'org-demo', region:'EU', current_utc:now, actor_authorized:true, daily_fx_volume_usd:0, merchant_whitelisted:true, token_issued_at:'2026-12-07T09:14:00.000Z', token_expires_at:'2026-12-07T09:15:00.000Z', jurisdiction_status:'allowed', ...extra.context },
    ...extra.request
  };
}

test('FX within daily cap is proposal-only and never execution-authorized',()=>{
  const result=evaluatePolicy(request('fx_hedge'));
  assert.equal(result.allowed,true); assert.equal(result.execution_authorized,false); assert.equal(result.hitl_required,false);
});
test('FX projected daily volume above 100k is blocked',()=>{
  const result=evaluatePolicy(request('fx_hedge',{context:{daily_fx_volume_usd:70000}}));
  assert.equal(result.allowed,false); assert.equal(result.policy_id,'POL-FX-003'); assert.equal(result.limits_checked[0].passed,false);
});
test('large FX request is blocked by stricter 100k cap before 250k HITL threshold',()=>{
  const result=evaluatePolicy(request('fx_hedge',{request:{proposed_action:{amount_usd:260000,target_resource:'treasury:demo'}}}));
  assert.equal(result.allowed,false); assert.equal(result.policy_id,'POL-FX-003');
});
test('expired SPT is fail-closed and cannot be automatically retried',()=>{
  const result=evaluatePolicy(request('payment_authorization',{context:{token_issued_at:'2026-12-07T09:10:00.000Z',token_expires_at:'2026-12-07T09:12:00.000Z'}}));
  assert.equal(result.allowed,false); assert.equal(result.policy_id,'POL-PAY-002');
});
test('non-whitelisted payment merchant cannot be authorized without a human',()=>{
  const result=evaluatePolicy(request('payment_authorization',{context:{merchant_whitelisted:false}}));
  assert.equal(result.allowed,true); assert.equal(result.hitl_required,true); assert.equal(result.execution_authorized,false);
});
test('missing token or actor authorization fails closed',()=>{
  assert.equal(evaluatePolicy(request('payment_authorization',{context:{token_expires_at:null}})).allowed,false);
  assert.equal(evaluatePolicy(request('pricing',{context:{actor_authorized:false}})).allowed,false);
});
test('fraud decisions always require human review, regardless of confidence',()=>{
  for(const confidence of [.3,.79,.8,.81,.99]) {
    const result=evaluatePolicy(request('fraud_block',{request:{confidence}}));
    assert.equal(result.allowed,true); assert.equal(result.hitl_required,true); assert.equal(result.execution_authorized,false);
  }
});
test('unknown contract jurisdiction is blocked; reviewed jurisdiction still requires HITL',()=>{
  assert.equal(evaluatePolicy(request('contract_generation',{context:{jurisdiction_status:undefined}})).allowed,false);
  const result=evaluatePolicy(request('contract_generation'));
  assert.equal(result.allowed,true); assert.equal(result.risk_tier,'critical'); assert.equal(result.hitl_required,true);
});
test('iot actuation is blocked by the generic platform policy',()=>{
  const result=evaluatePolicy(request('iot_action'));
  assert.equal(result.allowed,false); assert.equal(result.execution_authorized,false);
});
test('builds proposed or blocked event envelopes and never marks an allowed proposal executed',()=>{
  const req=request('pricing'); const decision=evaluatePolicy(req);
  const event=buildDecisionEvent({event_id:'01JQ8X2K3M4N5P6Q7R8S9T0VWX',correlation_id:'test-correlation',actor:{type:'agent',id:'pricing-v1'},domain:'pricing',intent:req.intent,inputs:{snapshot_hash:`sha256:${'a'.repeat(64)}`,sources:['fixture:sample'],confidence:.72},request:req,decision,created_at:now});
  assert.equal(event.outcome,'proposed'); assert.equal(event.hitl.required,true); assert.equal('executed_at' in event,false); assert.equal(event.effect.reversible,false);
  const blocked=evaluatePolicy(request('iot_action'));
  const blockedEvent=buildDecisionEvent({event_id:'01JQ8X2K3M4N5P6Q7R8S9T0VWY',correlation_id:'test-block',actor:{type:'system',id:'policy'},domain:'iot_action',intent:'Device change proposal',inputs:{snapshot_hash:`sha256:${'b'.repeat(64)}`,sources:['fixture:sample'],confidence:1},request:request('iot_action'),decision:blocked,created_at:now});
  assert.equal(blockedEvent.outcome,'blocked_by_policy');
});
test('unknown region, missing auth evidence, and malformed timestamp fail closed',()=>{
  assert.equal(evaluatePolicy(request('pricing',{context:{region:'XX'}})).allowed,false);
  assert.equal(evaluatePolicy(request('pricing',{context:{actor_authorized:undefined}})).allowed,false);
  assert.equal(evaluatePolicy(request('pricing',{context:{current_utc:'not-a-time'}})).allowed,false);
});
