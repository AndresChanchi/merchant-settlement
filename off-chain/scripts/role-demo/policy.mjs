import {roles} from './flow.mjs';
export function plan(state,now){
  if(state.network!=='preprod'||!Number.isSafeInteger(now)||now<=0)throw Error('Invalid clock or network');
  if(state.pending)return 'reconcile';
  if(![1,2].includes(state.step))return 'idle';
  const t=state.intent?.terms;
  if(!roles.includes(state.role)||!Number.isInteger(state.runs)||state.runs<1||state.runs>3||
     !t||typeof t.expiresAt!=='bigint'||t.expiresAt<=0n||t.gross!==10000n||t.feeBps!==100n)
    throw Error('Unexpected demo policy');
  const funded=state.step===2;
  if((funded?'funded':'open')!==state.phase||(funded?!state.intent.customer:state.intent.customer!==null))
    throw Error('Inconsistent payment state');
  if(BigInt(now)>=t.expiresAt)return funded?'refund':'cancel';
  return funded&&BigInt(now)+60000n<t.expiresAt?'settle':'wait';
}
export function allowFee(history,fee){
  if(!Array.isArray(history)||history.length>=15||typeof fee!=='bigint'||fee<=0n||fee>2000000n)
    throw Error('Demo transaction cap exceeded');
  let total=fee;
  for(const item of history){
    if(!/^[1-9]\d{0,6}$/.test(item.feeLovelace)||BigInt(item.feeLovelace)>2000000n)
      throw Error('Invalid fee history');
    total+=BigInt(item.feeLovelace);
  }
  if(total>30000000n)throw Error('Demo fee limit exceeded');
  return true;
}
