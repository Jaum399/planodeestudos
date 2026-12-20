const PREMIUM_PLANS = new Set(['mensal','premium','premium_medhub']);
function parseDate(v){ if(!v) return null; const d=new Date(v); return Number.isNaN(d.getTime())?null:d; }
function computeUserStats(users, now=new Date(), isPrivilegedUser=()=>false){
  const list=Array.isArray(users)?users:[];
  const day=86400000, d7=new Date(now-7*day), d30=new Date(now-30*day);
  let premiumActive=0,trialActive=0,trialExpired=0,signups7d=0,signups30d=0;
  const byArea={};
  for(const u of list){
    const privileged=isPrivilegedUser(u);
    if(!privileged && PREMIUM_PLANS.has(u.plan) && u.subscriptionStatus==='active') premiumActive++;
    const trialEnd=parseDate(u.trial_ends_at);
    if(trialEnd){ if(now<=trialEnd) trialActive++; else trialExpired++; }
    const created=parseDate(u.created_at);
    if(created){ if(created>=d7) signups7d++; if(created>=d30) signups30d++; }
    const area=String(u.area||'').trim()||'Não informado';
    byArea[area]=(byArea[area]||0)+1;
  }
  return { total:list.length, premiumActive, trialActive, trialExpired, signups7d, signups30d,
    byArea:Object.entries(byArea).map(([area,count])=>({area,count})).sort((a,b)=>b.count-a.count),
    generatedAt:now.toISOString() };
}
module.exports={computeUserStats};
