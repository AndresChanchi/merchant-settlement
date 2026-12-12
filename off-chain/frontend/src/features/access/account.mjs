export function balanceLabel(coins,language){
 if(coins===undefined)return language==='es'?'Saldo por verificar':'Balance unavailable';
 if(coins===0n)return language==='es'?'Sin fondos':'No funds';
 const whole=(coins/1000000n).toLocaleString(language);
 const fractional=String(coins%1000000n).padStart(6,'0').replace(/0+$/,'');
 return whole+(fractional?(language==='es'?',':'.')+fractional:'')+' tADA';
}

export function providers(registry){
 return Object.entries(registry??{})
  .filter(([id,w])=>id!=='google'&&typeof w?.enable==='function')
  .map(([id,w])=>[id,String(w.name||id).slice(0,25)]);
}
