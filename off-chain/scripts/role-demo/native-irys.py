"""Static or hosted acceptance. Read-only diagnostic, no credentials, no tx."""
import os,re,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
isolated=sys.argv[1:]==['isolated']
tx=os.getenv('IRYS_TX','EujGbD3JLAthUZshMTRPWzxjEYTNH16ytsVpq9PcKWQF')
if not re.fullmatch('[1-9A-HJ-NP-Za-km-z]{42,44}',tx):sys.exit('Invalid manifest')
base='https://z2u6z42fvqz3p3odb7yon5glhuowpszttlhucirtuhffj4jxb4ma.devnet-1.datasprite-cdn.com/'+tx+'/'
node=os.getenv('VITE_GRANT_OGMIOS') or 'wss://ogmios-api.testnet.dandelion.link'
if not re.fullmatch(r'wss://[a-z0-9.-]+(:[0-9]+)?/?',node):sys.exit('Public WSS origin required')
bank='addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62'
source=(root/'frontend/src/features/access/grant-network.mjs').read_text()
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
    page=b.new_page(service_workers='block')
    static=set()
    forbidden=[]
    errors=[]
    def watch(req):
        host=urlsplit(req.url).hostname
        if host in ('localhost','127.0.0.1','::1') or host and host.endswith('.localhost'):forbidden.append(host)
        if host and host!=urlsplit(page.url).hostname:print('Network',req.method,host)
    page.on('request',watch)
    page.on('requestfailed',lambda r: print('Failed',urlsplit(r.url).hostname,r.failure))
    page.on('pageerror',lambda e: errors.append(type(e).__name__))
    if isolated:
        files={base+x.relative_to(root/'frontend/dist').as_posix():x for x in (root/'frontend/dist').rglob('*') if x.is_file()}
        files[base]=files[base+'index.html']
        def deliver(route):
            url=route.request.url
            if route.request.method!='GET' or url not in files:
                forbidden.append('unknown local route')
                return route.abort()
            static.add(url)
            route.fulfill(path=files[url])
        page.route(base+'**',deliver)
    r=page.goto(base if isolated else 'https://testnet-gateway.irys.xyz/'+tx+'/',wait_until='domcontentloaded',timeout=35000)
    u=urlsplit(page.url)
    if not r or r.status!=200 or not re.fullmatch(r'[a-z2-7]{52}\.devnet-[0-9]+\.datasprite-cdn\.com',u.netloc) or u.scheme!='https' or u.path!='/'+tx+'/':sys.exit('Unexpected origin or manifest')
    page.wait_for_function("document.querySelector('#account-access')?.textContent.trim().length > 0",timeout=15000)
    print('Boot', 'isolated dist' if isolated else 'published',page.url,'files supplied',len(static))
    print('Read-only diagnostic',node)
    result=page.evaluate("""async ([node,bank])=>{
    """+source.replace('export function ','function ').replace('const g=await',"phase='genesis';const g=await").replace('requireValid(g?.era','magic=g?.networkMagic;requireValid(g?.era').replace('const tip=await',"phase='tip';const tip=await").replace('const age=','slot=tip?.slot;const age=')+"""
    let phase='open',magic,slot,params=false;
    try{
      const count=await exchange(publicSocket(node),WebSocket,async rpc=>{
        phase='parameters';
        const p=await rpc('queryLedgerState/protocolParameters');
        requireValid(Number.isSafeInteger(p?.minFeeCoefficient)&&p.minFeeCoefficient>0);
        params=true;phase='inventory';
        const rows=validate(await rpc('queryLedgerState/utxo',{addresses:[bank]}),bank);
        return rows.filter(x=>x.plain&&x.amount===100300000).length;
      });
      return {ok:true,magic,slot,params,count}
    }catch(e){return {ok:false,phase,magic,slot,params,error:e.message.slice(0,80)}}
    }""",[node,bank])
    print(result,'page errors',errors,'forbidden',forbidden)
    b.close()
    if forbidden or errors or not result['ok']:sys.exit('STOP direct read unverified. No transaction sent.')
    print('PASS reads only. Submission and independent inclusion untested.')
