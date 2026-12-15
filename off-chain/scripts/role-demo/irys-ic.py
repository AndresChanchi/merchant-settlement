"""Read-only reachability from the hosted page. No wallet or application credentials."""
import os,re,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, Error
tx=os.getenv('IRYS_TX','EujGbD3JLAthUZshMTRPWzxjEYTNH16ytsVpq9PcKWQF')
if not re.fullmatch('[1-9A-HJ-NP-Za-km-z]{42,44}',tx):
    sys.exit('Invalid manifest ID')
url=f'https://testnet-gateway.irys.xyz/{tx}/'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
    page=b.new_page(service_workers='block')
    try:
        res=page.goto(url,wait_until='domcontentloaded',timeout=35000)
    except Error as e:
        sys.exit('STOP Irys navigation '+str(e).splitlines()[0][:140])
    u=urlsplit(page.url)
    print('Hosted',res.status if res else 'unavailable',u.netloc,u.path)
    if not (res and res.status==200 and 'text/html' in res.headers.get('content-type','') and
            u.scheme=='https' and u.path=='/'+tx+'/' and
            re.fullmatch(r'[a-z2-7]{52}\.devnet-\d+\.datasprite-cdn\.com',u.netloc)):
        sys.exit('STOP verify effective origin and document')
    results=page.evaluate("""async()=>Promise.all([
      ['IC','https://icp-api.io/api/v2/status'],
      ['Sapphire','https://testnet.sapphire.oasis.io',{jsonrpc:'2.0',method:'eth_chainId',params:[],id:1}],
      ['Koios','https://preprod.koios.rest/api/v1/genesis']
    ].map(async ([name,url,data])=>{
      try {
        const r=await fetch(url,{credentials:'omit',redirect:'error',cache:'no-store',
          signal:AbortSignal.timeout(16000),...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
        const ok=r.ok&&(name==='IC'?r.headers.get('content-type')?.includes('application/cbor')&&(await r.arrayBuffer()).byteLength>0:
          name==='Sapphire'?Number((await r.json()).result)===23295:Number((await r.json())[0].networkmagic)===1);
        return [name, r.status, Boolean(ok)]
      }catch(e){return [name,e.name,false]}
    }))""")
    for name,status,ok in results:
        print(name,status,'reachable' if ok else 'unverified')
    if len(sys.argv)>1:
        from pathlib import Path
        import subprocess
        root=Path.cwd()/'off-chain'
        bundle=subprocess.check_output(['node_modules/.bin/esbuild','scripts/role-demo/hosted-query.mjs','--bundle','--platform=browser'],cwd=root).decode()
        ident=''
        if sys.argv[1]=='inventory':
            ident=os.getenv('VITE_GRANT_CANISTER','')
            if not re.fullmatch('[a-z2-7-]{10,63}',ident):
                sys.exit('STOP missing public canister ID')
        page.add_script_tag(content=bundle)
        print('Hosted diagnostic SDK',page.evaluate("id=>Promise.race([globalThis.merchantReach(id),new Promise((_,reject)=>setTimeout(()=>reject(Error('timeout')),90000))])",ident))
    b.close()
    if not all(r[2] for r in results[:2]):
        sys.exit('STOP IC or Sapphire unreachable. Do not deploy.')
    print('PASS transport only. No grant submission or user sign-in tested.')
