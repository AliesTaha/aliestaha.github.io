// The rooms and the street keep Pacific time, including daylight saving.
const coast=new Intl.DateTimeFormat('en-US',{
  timeZone:'America/Los_Angeles',weekday:'short',hour:'numeric',minute:'numeric',hourCycle:'h23'
});
export function pacific(now) {
  const parts=Object.fromEntries(coast.formatToParts(now).map(p=>[p.type,p.value]));
  return {minute:60*Number(parts.hour)+Number(parts.minute),
    weekend:parts.weekday==='Sat'||parts.weekday==='Sun'};
}
