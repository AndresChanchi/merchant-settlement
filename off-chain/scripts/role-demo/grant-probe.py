"""Read-only. Run with a public WSS origin in VITE_GRANT_OGMIOS."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
module = (Path(__file__).resolve().parents[2]/'frontend/src/features/access/grant-network.mjs').read_text()
bank = 'addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62'
origin = 'https://uoc72ytadpm5oh46x6ryc3y7zgz7go2gj3cl5fjjtpxndq6ui5hq.devnet-1.datasprite-cdn.com'
endpoint = os.environ.get('VITE_GRANT_OGMIOS','')
if not endpoint:
    raise SystemExit('Set VITE_GRANT_OGMIOS to a publicly authorized keyless wss://host or wss://host:port')
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
    page = browser.new_page()
    page.route(origin+'/',lambda route: route.fulfill(content_type='text/html',body='<title>Read-only Preprod probe</title>'))
    page.route(origin+'/grant.mjs',lambda route: route.fulfill(content_type='text/javascript',body=module))
    page.goto(origin+'/')
    result = page.evaluate("""async ([url,bank])=>{
        try{
            const {grantNetwork}=await import('/grant.mjs');
            return (await grantNetwork(url).inventory(bank)).length;
        }catch{return null}
    }""",[endpoint,bank])
    browser.close()
    if result is None:
        raise SystemExit('STOP no verified Preprod inventory. Check endpoint, origin permission, magic, ledger freshness and schema.')
    print('PASS synthetic Datasprite origin, real read. Eligible 100 tADA grants:',result)
    print('No signature, submission, receipt, or actual hosted origin tested.')
