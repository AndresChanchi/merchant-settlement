"""Dedicated testnet-only deployment. Never accepts a raw private key."""
from pathlib import Path
import os,subprocess as sp,sys,time,json,re,fcntl
here=Path(__file__).resolve().parent
rpc_url='https://testnet.sapphire.oasis.io'
def check(ok,why):
    if not ok:raise SystemExit(why)
def command(*args):
    return sp.check_output(args,cwd=here,text=True).strip()
def rpc(method,*params):
    request=json.dumps(dict(jsonrpc='2.0',id=1,method=method,params=params))
    r=json.loads(sp.check_output(['curl','-fsS','--max-time','45','-H','Content-Type: application/json','-d','@-',rpc_url],input=request,text=True))
    check(r.get('id')==1 and 'result' in r and not r.get('error'),'RPC failed: '+method+'. Check deployment record before retrying.')
    return r['result']
def write(path,record):
    with path.open('x') as f:
        json.dump(record,f);f.flush();os.fsync(f.fileno())
def verify(contract,obj,root,report=True):
    check(re.fullmatch('0x[0-9a-fA-F]{40}',contract),'Bad contract')
    check(rpc('eth_getCode',contract,'latest').lower()==obj['deployedBytecode']['object'].lower(),'Unexpected runtime code. Do not fund.')
    def call(data):return rpc('eth_call',dict(to=contract,data=data,gas='0x989680'),'latest')
    pub=call('0x63ffab31')[2:]
    # A synthetic input is never submitted or funded.
    sig=call('0x4bb49b21'+'ab'*32+'00'*32+'11'*28+'00'*4)[2:]
    js="""import {sourceAddress,signedGrant} from './frontend/src/features/access/sapphire.mjs';
const [pub,sig]=process.argv.slice(1);
await signedGrant({txHash:'ab'.repeat(32),outputIndex:0},'11'.repeat(28),pub,sig);
console.log(await sourceAddress(pub));"""
    addr=sp.check_output(['mise','exec','--','node','--input-type=module','-e',js,pub,sig],cwd=here.parents[1]/'off-chain',text=True).strip()
    check(re.fullmatch('addr_test1v[a-z0-9]+',addr),'Unexpected address')
    pin=root/'public.json'
    data=dict(contract=contract,pub=pub)
    if pin.exists():check(json.loads(pin.read_text())==data,'Unexpected key change')
    else:write(pin,data)
    if not report:return
    print('PASS runtime, Ed25519 and Cardano transaction hash')
    print('Contract',contract,'\nPreprod public faucet',addr,'\nPin saved for serve-public and build-public')
def main():
    op=sys.argv[1]
    check(op in ['plan','deploy','verify'],'Choose plan, deploy or verify')
    root=Path(command('git','rev-parse','--absolute-git-dir'))/'sapphire-preprod-v1'
    root.mkdir(exist_ok=True,mode=0o700)
    check(not root.is_symlink() and root.stat().st_mode&0o077==0,'Unsafe state directory')
    lock=(root/'lock').open('a');fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    sp.run(['forge','test','--root',str(here),'-vv'],cwd=here,check=True)
    obj=json.loads((here/'out/PreprodSponsor.sol/PreprodSponsor.json').read_text())
    check(rpc('eth_chainId')=='0x5aff','Wrong chain')
    journal=root/'deployment.json'
    if journal.exists():
        record=json.loads(journal.read_text())
        print('Existing deployment hash',record['hash'])
        tx=rpc('eth_getTransactionReceipt',record['hash'])
        check(tx and tx['status']=='0x1','Pending or failed. No automatic retry.')
        return verify(tx['contractAddress'],obj,root)
    check(op!='verify','No deployment record')
    name=os.environ.get('SAPPHIRE_ACCOUNT','vigiver-irys')
    check(re.fullmatch('[a-zA-Z0-9_-]{1,70}',name),'Use a Foundry account alias')
    expected=os.getenv('SAPPHIRE_ADDRESS','').strip()
    check(not expected or re.fullmatch('0x[0-9a-fA-F]{40}',expected),'Invalid SAPPHIRE_ADDRESS')
    sender=expected if op=='plan' and expected else command('cast','wallet','address','--account',name)
    check(re.fullmatch('0x[0-9a-fA-F]{40}',sender),'Unexpected sender')
    check(not expected or expected.lower()==sender.lower(),'Foundry account differs from SAPPHIRE_ADDRESS')
    print('Sapphire Testnet · 23295 ·',sender,flush=True)
    balance=int(rpc('eth_getBalance',sender,'latest'),16)
    price=int(rpc('eth_gasPrice'),16)
    gas=3000000
    from decimal import Decimal
    print('Balance',Decimal(balance)/10**18,'TEST · Maximum deployment cost',Decimal(price*gas)/10**18,'TEST')
    check(balance>=price*gas and 0<price*gas<=10**18,'Check TEST balances and fees. Cap is 1 TEST.')
    if op=='plan':
        print('PASS network and budget. No signing or broadcast.')
        return
    check(input('Type SAPPHIRE to deploy on testnet: ')=='SAPPHIRE','Cancelled')
    nonce=int(rpc('eth_getTransactionCount',sender,'pending'),16)
    raw=command('cast','mktx','--account',name,'--chain','23295','--rpc-url',rpc_url,'--legacy','--gas-limit',str(gas),'--gas-price',str(price),'--nonce',str(nonce),'--create',obj['bytecode']['object'])
    check(re.fullmatch('0x[0-9a-fA-F]+',raw),'Signing failed')
    h=command('cast','keccak',raw)
    write(journal,dict(hash=h,sender=sender,nonce=nonce))
    print('Check this hash before any retry:',h,flush=True)
    check(rpc('eth_sendRawTransaction',raw)==h,'Uncertain broadcast')
    for _ in range(25):
        time.sleep(4)
        tx=rpc('eth_getTransactionReceipt',h)
        if tx:
            check(tx['status']=='0x1','Deployment failed')
            return verify(tx['contractAddress'],obj,root)
    raise SystemExit('Run oasis-verify later. No automatic rebroadcast.')
if __name__=='__main__':main()
