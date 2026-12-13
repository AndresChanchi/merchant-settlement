export function parseAda(raw){
 if(!/^(0|[1-9]\d{0,11})([.,]\d{1,6})?$/.test(raw))throw Error('tADA');
 const [a,b='']=raw.split(/[.,]/);
 const n=BigInt(a+b.padEnd(6,'0'));
 if(!n)throw Error('tADA');
 return n;
}
export function money(n){
 return (n/1000000n+'.'+String(n%1000000n).padStart(6,'0')).replace(/\.?0+$/,'');
}
