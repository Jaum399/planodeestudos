const test=require('node:test'); const assert=require('node:assert');
const {computeUserStats}=require('../src/services/userStats');
const now=new Date('2026-12-19T12:00:00Z');
test('conta agregados sem dados pessoais',()=>{
 const s=computeUserStats([
  {plan:'premium',subscriptionStatus:'active',area:'Medicina',created_at:'2026-12-18T12:00:00Z'},
  {plan:'free',trial_ends_at:'2026-12-25T12:00:00Z',area:'Direito',created_at:'2026-12-01T12:00:00Z'},
  {plan:'free',trial_ends_at:'2026-12-10T12:00:00Z',area:'Direito',created_at:'2026-10-01T12:00:00Z'},
  {plan:'free',area:'',created_at:'2026-12-19T12:00:00Z'},
 ],now);
 assert.deepEqual([s.total,s.premiumActive,s.trialActive,s.trialExpired,s.signups7d,s.signups30d],[4,1,1,1,2,3]);
 assert.equal(s.byArea[0].area,'Direito'); assert.equal(s.byArea[0].count,2);
});
test('lista vazia',()=>{const s=computeUserStats([],now); assert.equal(s.total,0);});
