// Continuous calendar segments keep old dates and the current season/day
// when the player changes how long future days and seasons last.
export const RHYTHMS=Object.freeze({
  balanced:{name:'Balanced',day:48,season:120},
  long:{name:'Long seasons',day:60,season:180},
  quick:{name:'Quick seasons',day:36,season:90},
  legacy:{name:'Original',day:90,season:90},
});
export const makeCalendar=(start=.04,pace='balanced')=>({v:1,segments:[{t:0,years:start,days:.12,pace}]});
const phase=v=>((v%1)+1)%1;
export function calendarAt(clock,t,start=.04){
  const segments=clock?.segments??[{t:0,years:start,days:.12,pace:'legacy'}];
  let s=segments[segments.length-1];if(t<s.t){s=segments[0];for(let i=1;i<segments.length&&segments[i].t<=t;i++)s=segments[i];}
  const r=RHYTHMS[s.pace]??RHYTHMS.legacy,delta=t-s.t,years=s.years+delta/(r.season*4),days=s.days+delta/r.day,yp=phase(years),dp=phase(days),si=Math.floor(yp*4),progress=yp*4-si;
  return {pace:s.pace,years,days,year:Math.floor(years),yp,dp,si,seasonProgress:progress,seasonLength:r.season,dayLength:r.day,seasonLeft:(1-progress)*r.season,dayLeft:(1-dp)*r.day};
}
export function setCalendarPace(clock,t,pace){
  if(!RHYTHMS[pace]||pace==='legacy'||!clock)return false;
  const last=clock.segments.at(-1);if(last.pace===pace)return true;
  if(t<last.t-.001||clock.segments.length>=128&&t>last.t+.001)return false;
  const {years,days}=calendarAt(clock,t),next={t,years,days,pace};
  if(Math.abs(t-last.t)<.001)clock.segments[clock.segments.length-1]=next;
  else clock.segments.push(next);
  return true;
}
export function readCalendar(raw,t,start=.04){
  const a=raw?.segments;
  if(raw?.v===1&&Array.isArray(a)&&a.length&&a.length<=128&&a[0]?.t===0){
    const out=[];
    for(const q of a){
      if(!q||!RHYTHMS[q.pace]||![q.t,q.years,q.days].every(Number.isFinite)||q.t<0||q.t>t+.001||out.length&&q.t<=out.at(-1).t)break;
      if(out.length){const before=calendarAt({segments:out},q.t,start);if(Math.abs(before.years-q.years)>.001||Math.abs(before.days-q.days)>.001)break;}
      out.push({t:q.t,years:q.years,days:q.days,pace:q.pace});
    }
    if(out.length===a.length)return {v:1,segments:out};
  }
  // Previous v3 Frontier saves used the original one-day seasons. Preserve
  // that entire history, then start the new calendar from the exact phase.
  const clock=makeCalendar(start,t>0?'legacy':'balanced');
  if(t>0)setCalendarPace(clock,t,'balanced');return clock;
}
