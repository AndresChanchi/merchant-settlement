import {bounded,hex,invariant} from './abi.js';
export type Rule={ref:string;total:bigint;partner:string;pct:bigint};
export function allocation(r:Rule,ref:string,total:bigint,owner:string){
 invariant(r.ref===hex(ref,32)&&r.total===bounded(total)&&hex(r.partner,28)!==hex(owner,28)&&bounded(r.pct)<100n,'Invalid distribution');
 const share=total*r.pct/100n;
 return [bounded(share),bounded(total-share)] as const;
}
export function repayment(b:string,l:string,k:string,due:number,now:number){
 invariant(hex(b,28)!==hex(l,28)&&Number.isSafeInteger(due)&&Number.isSafeInteger(now),'Invalid terms');
 if(k===b&&now+20000<due)return 'repay';
 if(k===l&&now>due+2000)return 'claim';
 throw Error('Check deadline and account');
}
export function marketQuote(x:bigint,y:bigint,q:bigint,fee:bigint){
 invariant(fee>=0n&&fee<10000n,'Invalid pool fee');
 const paid=bounded(q)*(10000n-fee);
 return bounded(paid*bounded(y)/(bounded(x)*10000n+paid));
}
