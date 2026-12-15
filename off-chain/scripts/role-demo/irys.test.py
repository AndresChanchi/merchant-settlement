"""Isolated synthetic HTTPS route, fake identity and faucet. Never sends network requests."""
import base64, json, os, time, hashlib, re
from pathlib import Path
from urllib.parse import urlsplit,parse_qs,urlencode
from cryptography.hazmat.primitives.asymmetric import rsa,padding,ed25519
from cryptography.hazmat.primitives import hashes
from playwright.sync_api import sync_playwright,expect
def enc(b):return base64.urlsafe_b64encode(b).decode().rstrip('=')
def pack(x):return enc(json.dumps(x,separators=(',',':')).encode())
key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
jwk=dict(kid='fixture',kty='RSA',use='sig',alg='RS256',e='AQAB',n=enc(key.public_key().public_numbers().n.to_bytes(256,'big')))
def token(client,nonce):
 now=int(time.time())
 msg=pack(dict(kid='fixture',alg='RS256'))+'.'+pack(dict(iss='https://accounts.google.com',sub='fixture',aud=client,nonce=nonce,iat=now,exp=now+3600))
 return msg+'.'+enc(key.sign(msg.encode(),padding.PKCS1v15(),hashes.SHA256()))
root=Path('frontend/dist').resolve()
site='https://gateway.irys.xyz'
prefix='/GtNmfzjLyLc7WTXskAprNyBUfzW8KdENLWfN2AE6kXKD/'
vercel=os.getenv('VERCEL_FIXTURE')=='1'
if vercel:site,prefix='https://merchant.vercel.app','/'
url=site+prefix
sponsor=ed25519.Ed25519PrivateKey.from_private_bytes(bytes([42])*32)
pub=sponsor.public_key().public_bytes_raw().hex()
bank='addr_test1vqwlka9ge0x6y4xxtdwatk2alz0kpv5tz80ymgk76w7plxcke422n'
state={}
direct=os.getenv('GRANT_SOCKET_TEST')=='1'
def ogmios(socket):
 def respond(raw):
  q=json.loads(raw)
  assert set(q)<=set(('jsonrpc','id','method','params'))
  method=q['method']
  args=q.get('params')
  if method=='queryNetwork/genesisConfiguration':
   assert args=={'era':'shelley'}
   result=dict(era='shelley',network='testnet',networkMagic=1)
  elif method=='queryNetwork/tip':
   result=dict(id='bc'*32,slot=int(time.time())-1655683200)
  elif method=='queryLedgerState/utxo':
   a=args['addresses'][0]
   assert args=={'addresses':[a]} and a.startswith('addr_test1v')
   def utxo(tx,i,n):
    return dict(transaction=dict(id=tx),address=a,index=i,value=dict(ada=dict(lovelace=n)))
   if a==bank:result=[] if state.get('sent') else [utxo('ab'*32,0,100300000)]
   elif state.get('sent'):
    result=[utxo(state['txid'],0,95000000),utxo(state['txid'],1,5000000)]
   else:result=[]
  else:
   assert method=='submitTransaction' and args=={'transaction':{'cbor':state['raw']}}
   state['sent']=state.get('sent',0)+1
   assert state['sent']==1
   result=dict(transaction=dict(id=state['txid']))
  socket.send(json.dumps(dict(jsonrpc='2.0',method=method,id=q['id'],result=result)))
 socket.on_message(respond)
def route(r):
 u=urlsplit(r.request.url)
 h={'access-control-allow-origin':'*','access-control-allow-headers':'content-type, authorization','access-control-allow-methods':'POST, GET, OPTIONS'}
 if r.request.method=='OPTIONS':return r.fulfill(status=204,headers=h)
 auth=r.request.headers.get('authorization','')
 if auth and 'token_for_testing' in auth:assert u.hostname=='preprod.koios.rest'
 if direct and u.hostname=='preprod.koios.rest':return r.abort()
 if u.hostname=='preprod.koios.rest' and state.get('need_token'):
  if auth!='Bearer token_for_testing_123456':return r.abort()
  state.setdefault('routes',set()).add(u.path.split('/')[-1])
 if vercel and u.hostname=='preprod.koios.rest':
  state['unexpected']=True
  return r.abort()
 if vercel and u.hostname=='merchant.vercel.app' and u.path.startswith('/api/'):
  assert u.path.startswith('/api/blockfrost/api/v0/')
  assert not auth and 'project_id' not in r.request.headers
  path=u.path.split('/api/v0/')[1]
  if path=='genesis':return r.fulfill(json={'network_magic':1})
  if path=='blocks/latest':return r.fulfill(json={'time':int(time.time())})
  if path.startswith('addresses/'):
   addr=path.split('/')[1]
   if parse_qs(u.query).get('page')!=['1']:return r.fulfill(json=[])
   values=[100300000] if addr==bank and not state.get('sent') else [95000000,5000000] if addr.startswith('addr_test1v') and addr!=bank and state.get('sent') else []
   return r.fulfill(json=[dict(tx_hash=state.get('txid','ab'*32) if addr!=bank else 'ab'*32,output_index=i,address=addr,amount=[dict(unit='lovelace',quantity=str(n))],data_hash=None,inline_datum=None,reference_script_hash=None) for i,n in enumerate(values)])
  if path=='tx/submit':
   assert not state.get('sent') and r.request.post_data_buffer.hex()==state['raw']
   state['sent']=1
   return r.fulfill(json=state['txid'],status=202)
  if path=='txs/'+state.get('txid','-'):return r.fulfill(json={'hash':state['txid'],'valid_contract':True})
  return r.abort()
 if r.request.url.startswith(url):
  p=(root/(u.path[len(prefix):] or 'index.html')).resolve()
  if root not in p.parents or not p.is_file():return r.abort()
  return r.fulfill(path=p)
 if u.hostname=='accounts.google.com':
  q={k:v[0] for k,v in parse_qs(u.query).items()}
  assert q['redirect_uri']==url+'auth/callback.html'
  dest=q['redirect_uri']+'#'+urlencode(dict(state=q['state'],id_token=token(q['client_id'],q['nonce'])))
  return r.fulfill(content_type='text/html',body='<script>location.replace('+json.dumps(dest)+')</script>')
 if u.path.endswith('/certs'):data={'keys':[jwk]}
 elif u.hostname=='testnet.sapphire.oasis.io':
  req=r.request.post_data_json
  if req['method']=='eth_chainId':result='0x5aff'
  else:
   assert req['method']=='eth_call'
   d=req['params'][0]['data']
   if d=='0x63ffab31':result='0x'+pub
   else:
    assert d.startswith('0x4bb49b21'+'ab'*32+'0'*64)
    dest=d[138:194]
    body='a30081825820'+'ab'*32+'00018282581d60'+dest+'1a05a995c082581d60'+dest+'1a004c4b40021a000493e0'
    txid=hashlib.blake2b(bytes.fromhex(body),digest_size=32).digest()
    sig=sponsor.sign(txid).hex()
    state.update(txid=txid.hex(),raw='84'+body+'a10081825820'+pub+'5840'+sig+'f5f6')
    result='0x'+sig
  data={'jsonrpc':'2.0','id':1,'result':result}
 elif u.path.endswith('/genesis'):data=[dict(networkid='Testnet',networkmagic='1')]
 elif u.path.endswith('/tip'):data=[dict(block_time=int(time.time()))]
 elif u.path.endswith('/address_utxos'):
  assert r.request.post_data_json=={'_addresses':[bank],'_extended':True}
  if not state.get('stock'):return r.fulfill(status=503,headers=h)
  state['fallback']=True
  data=[dict(address=bank,tx_hash='ab'*32,tx_index=0,value='100300000',asset_list=[],datum_hash=None,inline_datum=None,reference_script=None)]
 elif u.path.endswith('/address_info'):
  address=r.request.post_data_json['_addresses'][0]
  items=[]
  if address==bank and not state.get('stock'):return r.fulfill(json=[],headers=h)
  if address==bank and state.get('stock')==2 and not state.get('sent'):return r.fulfill(status=503,headers=h)
  elif address.startswith('addr_test1v') and state.get('sent'):items=[dict(tx_hash=state['txid'],tx_index=i,value=str(n),asset_list=[]) for i,n in enumerate((95000000,5000000))]
  if state.get('desk') and address.startswith('addr_test1v') and items:
   items[0]['asset_list']=[dict(policy_id='32'*28,asset_name='4d532d54455354',quantity='9900')]
  data=[dict(address=address,utxo_set=items)]
 elif u.path.endswith('/submittx'):
  assert not state.get('sent') and r.request.post_data_buffer.hex()==state['raw']
  state['sent']=True
  return r.fulfill(status=202,body=state['txid'],headers=h)
 elif u.path.endswith('/tx_info'):data=[dict(tx_hash=state['txid'],absolute_slot=1,valid_contract=True)]
 else:return r.abort()
 r.fulfill(json=data,headers=h)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
 ctx=browser.new_context();ctx.route('**/*',route)
 p=ctx.new_page();p.set_default_timeout(15000)
 p.on('pageerror',lambda e:print('error',e))
 if direct:p.route_web_socket('wss://ogmios.fixture.invalid/**',ogmios)
 p.goto(url)
 for lang in ('ru','pt','es','en'):
  p.set_viewport_size(dict(width=360 if lang in ('ru','es') else 1280,height=800))
  p.click('#locale')
  p.click('[data-lang='+lang+']')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth && document.documentElement.lang')==lang
  p.click('#try-market')
  expect(p.locator('#finance')).to_contain_text('498 MS-TEST')
  p.locator('#finance nav button').nth(2).click()
  expect(p.locator('#finance')).to_contain_text('690 MS-TEST')
  p.keyboard.press('Escape')
  expect(p.locator('#finance')).not_to_be_visible()
 print('PASS four languages and unsigned swap demo')
 if vercel and os.getenv('BLOCK_POPUPS')=='1':p.evaluate('window.open=()=>null')
 p.click('#account-access');p.click('.google-entry');p.click('#new-device')
 if vercel and os.getenv('BLOCK_POPUPS')=='1':assert not p.evaluate('sessionStorage.getItem("ms:oauth:tab") || location.href.includes("id_token")')
 with p.expect_download() as pending:p.click('#save-ms1')
 assert pending.value.path().read_text()==p.input_value('#device-code')
 pending.value.delete()
 p.click('#copy-ms1')
 state['need_token']=True
 p.click('#saved-device')
 expect(p.locator('#wallet')).to_contain_text('addr_test1')
 if direct or vercel:
  expect(p.locator('#account-access')).to_contain_text('No funds')
  p.click('#top-up')
  expect(p.locator('#koios-access')).to_be_hidden()
  btn=p.locator('#oasis-action')
  expect(btn).to_have_text('Receive 100 tADA')
  btn.click()
  p.click('#review-dialog button[value=approve]')
  expect(p.locator('#account-access')).to_contain_text('100 tADA',timeout=25000)
  assert state['sent']==1 and p.evaluate("!window.cardano && !Object.keys(localStorage).some(k=>k.startsWith('ms:ogmios-grant:'))")
  assert not state.get('unexpected')
  print('PASS Vercel adapter fixture, one submission, 95+5' if vercel else 'PASS synthetic Ogmios, blocked Koios, no extension, single exact submission, 95+5 receipt')
  browser.close()
  raise SystemExit(0)
 expect(p.locator('#account-access')).to_contain_text('Balance unavailable')
 p.click('#pool-support')
 expect(p.locator('#oasis-action')).to_have_text('Review 100.3 tADA contribution')
 expect(p.locator('#oasis-copy')).to_contain_text('without installing a wallet')
 p.click('#fund-back')
 p.click('#top-up')
 btn=p.locator('#oasis-action')
 expect(p.locator('#oasis-stock')).to_contain_text('could not check')
 expect(btn).to_be_enabled()
 p.fill('#koios-personal','token_for_testing_123456')
 state['stock']=1
 p.click('#koios-apply')
 assert not p.input_value('#koios-personal')
 expect(p.locator('#oasis-stock')).to_contain_text('No grants left')
 expect(p.locator('#oasis-last')).to_contain_text('Check 1')
 btn.click()
 expect(p.locator('#oasis-last')).to_contain_text('Check 2')
 expect(btn).to_be_enabled()
 assert not state.get('txid')
 state['stock']=2
 expect(btn).to_have_text('Receive 100 tADA',timeout=35000)
 btn.click()
 p.click('#review-dialog button[value=approve]')
 expect(p.locator('#account-access')).to_contain_text('100 tADA',timeout=20000)
 assert state.get('fallback') and state.get('sent') and p.evaluate("localStorage.getItem('ms:preprod:login:v1')===null && !window.cardano")
 assert p.evaluate("indexedDB.databases().then(d=>!d.some(x=>x.name==='ms-preprod-device'))")
 assert {'genesis','address_utxos','submittx','address_info'}<=state['routes']
 assert p.evaluate("!JSON.stringify([localStorage,sessionStorage]).includes('token_for_testing')")
 print('PASS MS1 export and Koios session token isolation')
 print('PASS Irys path + Google + Sapphire 100 tADA from zero (fixtures)')
 if p.locator('#fund-back').is_visible():p.click('#fund-back')
 if not p.locator('#finance-account').is_visible():p.click('#account-access')
 p.click('#finance-account')
 expect(p.locator('#finance-summary')).to_contain_text('100 tADA')
 expect(p.locator('#finance-preview')).to_contain_text('6 tADA')
 p.fill('#finance-amount','1.5')
 expect(p.locator('#finance-review')).to_be_disabled()
 p.fill('#finance-amount','7')
 expect(p.locator('#finance-review')).to_be_enabled()
 assert p.evaluate("location.hash==='#treasury' && document.querySelector('#view-treasury #finance')!==null")
 p.click('#finance-swap')
 expect(p.locator('#finance')).to_contain_text('Trade in any store')
 assert p.locator('#finance-summary').inner_text().find('100 tADA')>=0
 expect(p.locator('#finance-review')).to_be_disabled()
 p.set_viewport_size(dict(width=360,height=740))
 p.click('#finance-split')
 assert p.eval_on_selector('#finance','e=>e.scrollWidth<=e.clientWidth')
 expect(p.locator('#finance-review')).to_be_disabled()
 print('PASS Preprod desk from Google at zero token balance')
 state['desk']=True
 p.click('#finance-pool')
 expect(p.locator('#finance-preview')).to_contain_text('3000 MS-TEST')

 p.click('#finance-split')
 assert p.locator("#finance").get_attribute("data-tab")=="split"
 p.fill('#finance-tokens','9900')
 p.fill('#finance-to',bank)
 expect(p.locator('#finance-preview')).to_contain_text('2970 MS-TEST')
 expect(p.locator('#finance-preview')).to_contain_text('6930 MS-TEST')
 print('PASS liquidity and 30% distribution on mobile')
 p.click('#finance-loan')
 expect(p.locator('#finance-review')).to_be_disabled()
 expect(p.locator('#finance')).to_contain_text('repay 11')
 p.fill('#finance-to','addr_test1qqfuxudkjhh33a0pq6kqnd2xddv5fyvqhp3s0mx7eam87aaqqpzpphzvnxe7dqup7xq6mrlew2mfxmnmht37kad3p2hqdnfelj')
 expect(p.locator('#finance-review')).to_be_enabled()
 print('PASS named base-address lender, inline treasury and pool guidance')
 assert p.evaluate("location.pathname") == prefix
 url='https://5qeiu4xlk222gypmfh6ctykkwmzh3mwcleilsq3gba2hj3av7vaa.devnet-1.datasprite-cdn.com'+prefix
 p.goto(url+'#treasury')
 expect(p.locator('#view-treasury')).to_be_visible()
 p.goto(url+'#overview')
 p.click('#try-market')
 expect(p.locator('#finance')).to_contain_text('498 MS-TEST')
 print('PASS nested gateway and CDN paths')
 browser.close()
