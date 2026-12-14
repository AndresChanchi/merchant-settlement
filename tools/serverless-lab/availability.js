// Read-only template. Bind both placeholders before authorizing the resulting CID.
const vault="__PKP__"
const sealed="__SEALED__"
const bank='addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62'
function select(rows){
  if(!Array.isArray(rows)||rows.length>100)throw Error()
  const seen=new Set()
  let count=0
  for(const row of rows){
    if(!/^[a-f0-9]{64}$/.test(row.tx_hash)||!Number.isSafeInteger(row.output_index)||row.output_index<0||!Array.isArray(row.amount))throw Error()
    const ref=row.tx_hash+'#'+row.output_index
    if(seen.has(ref))throw Error()
    seen.add(ref)
    if(row.address===bank&&row.amount.length===1&&row.amount[0].unit==='lovelace'&&row.amount[0].quantity==='100300000'&&row.inline_datum==null&&row.data_hash==null&&row.reference_script_hash==null)count++
  }
  return count
}
async function main(){
  try{
    if(vault==='__PKP__'||sealed==='__SEALED__')throw Error()
    const key=await Lit.Actions.Decrypt({pkpId:vault,ciphertext:sealed})
    if(typeof key!=='string'||!/^[A-Za-z0-9_-]{12,256}$/.test(key))throw Error()
    async function read(path){
      const response=await fetch('https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0/'+path,{
        method:'GET',redirect:'error',headers:{project_id:key,Accept:'application/json'}
      })
      if(response.status!==200)throw Error()
      return response.json()
    }
    if((await read('genesis')).network_magic!==1)throw Error()
    return {networkMagic:1,eligiblePage1:select(await read('addresses/'+bank+'/utxos?page=1'))}
  }catch{throw Error('unavailable')}
}
