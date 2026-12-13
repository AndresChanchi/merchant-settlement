export function balanceLabel(coins,language){
 if(coins===undefined)return language==='es'?'Saldo por verificar':language==='pt'?'Saldo indisponível':language==='ru'?'Баланс недоступен':'Balance unavailable';
 if(coins===0n)return language==='es'?'Sin fondos':language==='pt'?'Sem saldo':language==='ru'?'Нет средств':'No funds';
 const whole=(coins/1000000n).toLocaleString(language);
 const fractional=String(coins%1000000n).padStart(6,'0').replace(/0+$/,'');
 return whole+(fractional?(language==='en'?'.':',')+fractional:'')+' tADA';
}

export function providers(registry){
 return Object.entries(registry??{})
  .filter(([id,w])=>id!=='google'&&typeof w?.enable==='function')
  .map(([id,w])=>[id,String(w.name||id).slice(0,25)]);
}
