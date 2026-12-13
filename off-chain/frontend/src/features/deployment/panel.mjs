export function summary(slots){
 const rows=slots.filter(s=>!s.key.includes(':buyer-')).map(s=>s.state.confirmed);
 return [new Set(rows.filter(x=>x.account).map(x=>x.account.marker)).size,
  rows.filter(x=>!x.account).length,rows.filter(x=>x.intent).length];
}
