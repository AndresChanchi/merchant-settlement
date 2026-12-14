"""Real built JS with a synthetic CIP-30 extension. Block every remote request."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
root=Path('frontend/dist').resolve()
prefix='/demo/'
host='offline.devnet-1.datasprite-cdn.com'
def exercise(browser,magic):
 ctx=browser.new_context(locale='en-US')
 external=[]
 def route(r):
  u=urlsplit(r.request.url)
  if u.hostname!=host or not u.path.startswith(prefix):
   external.append(u.hostname);return r.abort()
  path=(root/(u.path[len(prefix):] or 'index.html')).resolve()
  if not path.is_relative_to(root) or not path.is_file():return r.abort()
  r.fulfill(path=path)
 ctx.route('**/*',route)
 page=ctx.new_page()
 page.set_default_timeout(12000)
 page.add_init_script('''const magic=VALUE;
 window.calls=[];window.cardano={sample:{name:'Sample',apiVersion:'1.0.0',supportedExtensions:magic?[{cip:142}]:[],
 enable:async(options)=>{calls.push(options?.extensions?.[0]?.cip||0);
 return {getNetworkId:async()=>0,getBalance:async()=>'1a00b71b00',getChangeAddress:async()=>'60'+'ab'.repeat(28),
 ...(magic?{cip142:{getNetworkMagic:async()=>magic}}:{}),
 signTx:async()=>{calls.push('signed');throw Error()},submitTx:async()=>{calls.push('submitted');throw Error()}}}}}
 '''.replace('VALUE',str(magic)))
 page.goto('https://'+host+prefix)
 page.click('#account-access')
 page.click('#wallet-list button')
 if magic==2:
  expect(page.locator('#login-info')).to_contain_text('Preprod')
  assert not page.evaluate("document.body.dataset.signed")
 else:
  expect(page.locator('#account-access')).to_contain_text('12 tADA')
  expect(page.locator('#account-network')).to_contain_text('Preprod' if magic else 'Testnet')
  expect(page.locator('#wallet')).to_contain_text('addr_test1')
  page.click('#personal-connect')
  expect(page.locator('#view-setup')).to_be_visible()
  expect(page.locator('#wallet-balance')).to_have_text('12.000000',timeout=1500)
  assert not external,external
  page.click('#use-deployment')
  page.wait_for_function("!document.body.hasAttribute('data-working')")
  assert external and set(external)=={'preprod.koios.rest'},external
  expect(page.locator('#account-access')).to_contain_text('12 tADA')
 assert page.evaluate('window.calls')==[142 if magic else 0]
 ctx.close()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
 for magic in (2,1,0):exercise(b,magic)
 b.close()
 print('PASS offline wallet, CIP-142 Preprod, Preview rejection, ledger required before setup')
