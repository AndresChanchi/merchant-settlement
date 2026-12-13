export function credited(utxos,address,hash,v2=false){
 if(!/^[a-f0-9]{64}$/.test(hash)||!Array.isArray(utxos))return false;
 const paid=utxos.filter(({input,output})=>input.txHash===hash&&output.address===address&&
  Number.isSafeInteger(input.outputIndex)&&input.outputIndex>=0&&
  output.amount.length===1&&output.amount[0].unit==='lovelace'&&
  ['5000000',v2?'19000000':'7000000'].includes(output.amount[0].quantity));
 return paid.length===2&&paid[0].input.outputIndex!==paid[1].input.outputIndex&&
  paid[0].output.amount[0].quantity!==paid[1].output.amount[0].quantity;
}
