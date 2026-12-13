import { KoiosProvider, type UTxO } from '@meshsdk/core';
import { invariant } from './abi.js';

export function genesis(rows:any) {
  invariant(Array.isArray(rows) && rows.length===1 && rows[0]?.networkid==='Testnet'
    && String(rows[0].networkmagic)==='1', 'Expected Cardano Preprod');
  return {network_magic:1};
}
export function block(rows:any, now=Date.now()) {
  const time=rows?.[0]?.block_time;
  invariant(Array.isArray(rows) && rows.length===1 && Number.isSafeInteger(time)
    && time>0 && time*1000<=now+30000 && time*1000>=now-300000, 'Stale or invalid Preprod tip');
  return {time};
}
export function inclusion(hash:string, tx:{hash?:unknown;validContract?:unknown}) {
  invariant(/^[0-9a-f]{64}$/.test(hash) && tx.hash===hash && typeof tx.validContract==='boolean',
    'Unknown transaction validity. Keep pending.');
  return {hash,valid_contract:tx.validContract};
}
export {allowed} from './routes.js';

// Mesh's generic get() has provider-specific route and response semantics.
export class PreprodKoios extends KoiosProvider {
  constructor(loopback?:string,token='') {
    invariant(!loopback || loopback==='http://localhost:5173'|| loopback==='http://127.0.0.1:5173','Use the loopback application');
    invariant(!token||!loopback,'Never forward credentials to the local proxy');
    if(token) super('preprod',token);
    else super(loopback ? loopback+'/api/koios' : 'preprod');
  }
  override async get(path:string):Promise<any> {
    if(path==='genesis') return genesis(await super.get('genesis'));
    if(path==='blocks/latest') return block(await super.get('tip'));
    if(/^txs\/[0-9a-f]{64}$/.test(path)){
      const hash=path.slice(4);
      return inclusion(hash,await this.fetchTxInfo(hash));
    }
    throw new Error('Unsupported Preprod read');
  }
  // Mesh 2.0.1 converts address_info failures to []; never infer absence from that.
  override async fetchAddressUTxOs(address:string,asset?:string):Promise<UTxO[]> {
    invariant(/^addr_test1[a-z0-9]+$/.test(address),'Invalid test address');
    const rows=await this.post('address_info',{_addresses:[address]});
    invariant(Array.isArray(rows) && rows.length===1 && rows[0]?.address===address &&
      Array.isArray(rows[0].utxo_set),'Address not indexed or invalid Koios response');
    const seen=new Set<string>();
    const result:UTxO[]=[];
    for(const u of rows[0].utxo_set){
      const id=u.tx_hash+'#'+u.tx_index;
      invariant(/^[a-f0-9]{64}$/.test(u.tx_hash) && Number.isSafeInteger(u.tx_index) &&
        u.tx_index>=0 && !seen.has(id),'Invalid UTxO reference');
      seen.add(id);
      invariant(Array.isArray(u.asset_list),'Incomplete assets');
      const amount=[{unit:'lovelace',quantity:u.value},...u.asset_list.map((a:any)=>({
        unit:a.policy_id+(a.asset_name??''),quantity:a.quantity
      }))];
      invariant(new Set(amount.map(a=>a.unit)).size===amount.length &&
        amount.every(a=>typeof a.quantity==='string' && /^[1-9]\d*$/.test(a.quantity) &&
          (a.unit==='lovelace'||/^[a-f0-9]{56}(?:[a-f0-9]{2}){0,32}$/.test(a.unit))),'Invalid value');
      if(asset!==undefined&&!amount.some(a=>a.unit===asset))continue;
      invariant(!u.reference_script,'Reference scripts require a different provider');
      result.push({input:{txHash:u.tx_hash,outputIndex:u.tx_index},output:{
        address,amount,dataHash:u.datum_hash??undefined,plutusData:u.inline_datum?.bytes??undefined
      }});
    }
    return result;
  }
}
