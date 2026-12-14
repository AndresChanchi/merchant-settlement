"""Public requests only. No wallets, credentials, transactions or deployment."""
import json,subprocess,concurrent.futures,os,shutil,base64
from playwright.sync_api import sync_playwright
origin='https://uoc72ytadpm5oh46x6ryc3y7zgz7go2gj3cl5fjjtpxndq6ui5hq.devnet-1.datasprite-cdn.com'
code=base64.b32encode(bytes.fromhex('2c9eb7c03d2062516ca0a828c84b3a87d0365c47f71d326ea196f91031eefcac')).decode().rstrip('=').lower()
cases={
 'Lit':('https://api2.chipotle.litprotocol.com/core/v1/lit_action',{'code':'async function main(){return 42}','js_params':None}),
 'Oyster':('https://'+code+'.oyster.run/',{'num':60000}),
 'Demeter':('https://cardano-preprod.blockfrost-m1.dmtr.host/api/v0/genesis',None),
 'Koios':('https://preprod.koios.rest/api/v1/genesis',None),
 'Sapphire':('https://testnet.sapphire.oasis.io/',{'jsonrpc':'2.0','id':1,'method':'eth_chainId','params':[]})}
def http(args):
 client,name=args
 url,data=cases[name]
 cmd=[client,'-q','-sS','--max-time','18','-i','-H','Origin: '+origin]
 if data:cmd+=['-H','Content-Type: application/json','-d',json.dumps(data)]
 p=subprocess.run(cmd+[url],capture_output=True,timeout=24)
 h,_,body=p.stdout.rpartition(b'\r\n\r\n')
 print(client,name,p.returncode,[s[:120] for s in h.decode(errors='replace').splitlines() if s.lower().startswith(('http/','access-control-allow-origin:'))],body[:110] if name in ('Oyster','Lit','Sapphire') else b'')
if __name__=='__main__':
 with concurrent.futures.ThreadPoolExecutor(5) as pool:
  list(pool.map(http,[(c,n) for c in ('curl','curl.exe') if shutil.which(c) for n in cases]))
 with sync_playwright() as p:
  b=p.chromium.launch(proxy={'server':os.environ['LAB_PROXY']} if os.getenv('LAB_PROXY') else None,executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'))
  page=b.new_page()
  page.route(origin+'/',lambda r:r.fulfill(content_type='text/html',body='<title>Isolated origin</title>'))
  page.goto(origin+'/')
  page.on('requestfailed',lambda r:print('Failed',r.method,r.failure))
  print('Synthetic origin, real fetch',page.evaluate("""async cases=>Promise.all(Object.entries(cases).map(async ([name,[url,data]])=>{
    try{const r=await fetch(url,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(18000),...(data?{method:'POST',body:JSON.stringify(data),headers:{'Content-Type':'application/json'}}:{})})
    return [name,r.status,(await r.text()).slice(0,85)]}catch(e){return [name,e.name]}
  }))""",cases))
  b.close()
