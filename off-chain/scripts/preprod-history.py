"""Bounded, read-only Preprod observations for CI. No signing or submission."""
import json,re,subprocess as sp,sys,time
BASE='https://preprod.koios.rest/api/v1/'
HASH=re.compile(r'[a-f0-9]{64}\Z')
ADDR=re.compile(r'addr_test1[a-z0-9]+\Z')
WALLETS=['addr_test1qqp4qdydacp4ze0jhfsk9r3me7lcqvaj68ufaujg3knc25470jv2d7j6vlsvcxvc3ceu9n7xqt33fcn55pfl2nfahtkqe92x9z','addr_test1qzd8wq6342zquy97568h88mz3zcg0tp4rr5rl8ftl4ervuhv8ex7s84kjwx55yxlytf0axa3xtf4d88srkckrna5l06q0s3uwu','addr_test1qqfuxudkjhh33a0pq6kqnd2xddv5fyvqhp3s0mx7eam87aaqqpzpphzvnxe7dqup7xq6mrlew2mfxmnmht37kad3p2hqdnfelj']
DONATION='ad8fe990f300408d53d0e12d8b33e36d7636f2d07a7377c064bd96cd37a733b1'
GRANT='2649f43f3d24882cdfb41ddbd26a4f0aa71ec260356f16b7edb00b15e4e1e378'
MINT='798145d41ac3d0f14d12cc9440f4411d28e5cee096130d556a52d92e6641e864'
BANK='addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62'
def need(x,msg):
    if not x:raise ValueError(msg)
def read(path,data=None):
    args=['curl','-q','-fsS','--connect-timeout','10','--max-time','40','--proto','=https','--max-filesize','5000000','-H','Accept: application/json']
    if data is not None:args+=['-H','Content-Type: application/json','--data-binary','@-']
    return json.loads(sp.check_output(args+[BASE+path],input=json.dumps(data).encode() if data is not None else None,timeout=45))
def addr(x):return (x.get('payment_addr') or {}).get('bech32')
def tx_info(ids,get=read):
    if not ids:return []
    rows=get('tx_info',{'_tx_hashes':ids,'_inputs':True,'_assets':True,'_scripts':True})
    need(isinstance(rows,list) and len(rows)==len(ids) and {x['tx_hash'] for x in rows}==set(ids),'Incomplete tx_info response')
    return rows
def verify_grant(rows):
    tx={x['tx_hash']:x for x in rows};d,g,m=(tx[i] for i in (DONATION,GRANT,MINT))
    outs=[x for x in d['outputs'] if x['tx_index']==0]
    need(len(outs)==1 and addr(outs[0])==BANK and str(outs[0]['value'])=='100300000' and outs[0]['asset_list']==[],'Donation mismatch')
    need(len(g['inputs'])==1 and g['inputs'][0]['tx_hash']==DONATION and g['inputs'][0]['tx_index']==0 and str(g['fee'])=='300000','Grant input/fee mismatch')
    o=g['outputs'];need(len(o)==2 and sorted(str(x['value']) for x in o)==['5000000','95000000'] and addr(o[0])==addr(o[1]) and isinstance(addr(o[0]),str) and all(x['asset_list']==[] for x in o),'Grant outputs mismatch')
    ix=next(x['tx_index'] for x in o if str(x['value'])=='95000000')
    need(any(x['tx_hash']==GRANT and x['tx_index']==ix for x in m['inputs']),'Mint did not consume grant')
    need(all(c.get('valid_contract') is True for c in m.get('plutus_contracts',[])),'Mint contract validity mismatch')
    return {'donation':DONATION,'grant':GRANT,'mint':MINT,'grantLovelace':100000000,'networkFeeLovelace':300000}
def observe(a,get=read):
    address=a['address'];need(ADDR.fullmatch(address),'Wrong address')
    rows=get('address_txs?limit=20',{'_addresses':[address]});need(isinstance(rows,list) and len(rows)<=20,'Invalid or unbounded history')
    ids=list(dict.fromkeys(x['tx_hash'] for x in rows));need(all(HASH.fullmatch(x) for x in ids),'Invalid hashes')
    found=[]
    for tx in tx_info(ids,get):
        ins=[x for x in tx.get('inputs',[]) if addr(x)==address]
        outs=[x for x in tx.get('outputs',[]) if addr(x)==address]
        if not ins and not outs:continue
        scripts=tx.get('plutus_contracts') or []
        matched=[c for c in scripts if c.get('address')==address or (a.get('hash') and c.get('script_hash')==a['hash'])]
        found.append({'transaction':tx['tx_hash'],'blockHeight':tx.get('block_height'),'inputCount':len(ins),'outputCount':len(outs),'matchingValidScriptWitness':any(c.get('valid_contract') is True for c in matched),'explorer':'https://preprod.cardanoscan.io/transaction/'+tx['tx_hash']})
    return {'name':a['name'],'address':address,'scriptHash':a.get('hash'),'sampleLimit':20,'observed':found,'scope':'bounded address history; not a semantic audit'}
def main():
    with open(sys.argv[1]) as f:addresses=json.load(f)
    g=read('genesis');need(len(g)==1 and g[0]['networkid']=='Testnet' and str(g[0]['networkmagic'])=='1','Wrong network')
    grant=verify_grant(tx_info([DONATION,GRANT,MINT]))
    result=[]
    for a in addresses+[{'name':'Test account '+str(i+1),'address':w} for i,w in enumerate(WALLETS)]:
        try:result.append(observe(a))
        except (OSError,ValueError,KeyError,sp.SubprocessError) as e:
            result.append({'name':a['name'],'address':a['address'],'status':'unavailable','scope':'No historical conclusion'})
    print(json.dumps({'network':'preprod','observedAtUnix':int(time.time()),'verifiedGrant':grant,'addresses':result},indent=2))
if __name__=='__main__':main()
