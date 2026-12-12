type RequestId={policy:string;address:string;merchant:string;payment:string};
export function readRequest(hash:string):RequestId{
  const match=/^#pay-v1-preprod:([a-f0-9]{56}):(addr_test1[0-9a-z]{53}):([a-f0-9]{64}):([a-f0-9]{64})$/.exec(hash);
  if(!match||match[0]!==hash)throw Error('Invalid Preprod payment reference');
  return {policy:match[1]!,address:match[2]!,merchant:match[3]!,payment:match[4]!};
}
export function requestId(x:RequestId){
  const hash=['#pay-v1-preprod',x.policy,x.address,x.merchant,x.payment].join(':');
  readRequest(hash);return hash;
}
