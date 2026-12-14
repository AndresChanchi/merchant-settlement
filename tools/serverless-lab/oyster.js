// Current ES module job format. No secret, deployment or real payment.
export default {fetch:handle}
async function handle(req){
  if(req.method!=='POST'||new URL(req.url).pathname!=='/')return new Response(null,{status:405})
  const {num}=await req.json()
  if(!Number.isSafeInteger(num)||num<2||num>60000)return new Response(null,{status:400})
  let n=num
  const factors=[]
  for(let i=2;i*i<=n;i++)while(n%i===0){factors.push(i);n/=i}
  if(n>1)factors.push(n)
  return Response.json(factors)
}
