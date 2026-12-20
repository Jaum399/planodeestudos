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
const {listUsers}=require('../src/services/userStats');
test('lista admin com nome/e-mail/status sem segredos, busca e paginação',()=>{
 const r=listUsers([
  {name:'Ana',email:'ANA@Example.com',area:'Medicina',plan:'premium',subscriptionStatus:'active',created_at:'2026-12-18T12:00:00Z',password:'hash',token:'x'},
  {name:'Beto',email:'beto@example.com',area:'Direito',plan:'free',trial_ends_at:'2026-12-25T12:00:00Z',created_at:'2026-12-19T12:00:00Z'},
  {name:'Cida',email:'cida@example.com',area:'',plan:'free',trial_ends_at:'2026-12-10T12:00:00Z',created_at:'2026-12-01T12:00:00Z'},
  {name:'Davi',email:'davi@example.com',area:'ENEM',plan:'free',created_at:'2026-11-01T12:00:00Z'},
 ],{page:1,limit:2},now);
 assert.equal(r.total,4); assert.equal(r.totalPages,2); assert.equal(r.users[0].name,'Beto');
 assert.equal(r.users[0].status,'trial_active');
 assert.equal(JSON.stringify(r).includes('hash'),false);
 const s=listUsers([{name:'Ana',email:'ana@example.com',plan:'free'}],{q:'ana@'},now);
 assert.equal(s.users[0].status,'free');
});
