"""Offline browser checks on the built app. Google is intercepted before navigation."""
import base64,json,os,time
from playwright.sync_api import sync_playwright,expect
from cryptography.hazmat.primitives.asymmetric import rsa,padding
from cryptography.hazmat.primitives import hashes

def enc(b):return base64.urlsafe_b64encode(b).decode().rstrip('=')
def pack(x):return enc(json.dumps(x,separators=(',',':')).encode())
key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
jwk=dict(kid='fixture',kty='RSA',use='sig',alg='RS256',e='AQAB',n=enc(key.public_key().public_numbers().n.to_bytes(256,'big')))
def token(client,nonce):
 now=int(time.time())
 msg=pack(dict(kid='fixture',alg='RS256'))+'.'+pack(dict(iss='https://accounts.google.com',sub='fixture',aud=client,nonce=nonce,iat=now,exp=now+3600))
 return msg+'.'+enc(key.sign(msg.encode(),padding.PKCS1v15(),hashes.SHA256()))
script="""window.google={accounts:{id:{initialize(o){this.o=o},renderButton(el){const b=document.createElement('button');b.id='fixture';b.textContent='Test Google';b.onclick=async()=>this.o.callback({credential:await window.testToken(this.o.client_id,this.o.nonce)});el.append(b)}}}}"""
origin='http://localhost:5173'
import tempfile,subprocess,shutil,socket
from pathlib import Path
with tempfile.TemporaryDirectory() as directory, sync_playwright() as p:
 root=Path(directory)
 (root/'google-root').write_bytes(os.urandom(32))
 fixture=root/'fixture.mjs'
 fixture.write_text("globalThis.fetch=async url=>{if(url!=='https://www.googleapis.com/oauth2/v3/certs')throw Error();return Response.json("+json.dumps({'keys':[jwk]})+")}")
 proc=subprocess.Popen(['node','--import',str(fixture),'scripts/role-demo/google-server.mjs'],env=dict(os.environ,MS_PRIVATE_DIR=directory,VITE_GOOGLE_CLIENT_ID='123456-example.apps.googleusercontent.com',MS_OPERATOR=''))
 import atexit
 atexit.register(proc.terminate)
 for _ in range(100):
  assert proc.poll() is None
  try:
   with socket.create_connection(('127.0.0.1',5175),.2):break
  except OSError:time.sleep(.1)
 else:raise RuntimeError('Issuer unavailable')

 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
 for width in [360,1280]:
  page=b.new_page(viewport={'width':width,'height':840})
  dev=page.context.new_cdp_session(page)
  errors=[];requests=[]
  page.set_default_timeout(12000)
  page.expose_function('testToken',token)
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.route('https://accounts.google.com/**',lambda r:r.fulfill(body=script,content_type='application/javascript'))
  page.route('https://www.googleapis.com/**',lambda r:r.fulfill(json={'keys':[jwk]},headers={'access-control-allow-origin':'*'}))
  page.route('**/api/**',lambda r:(requests.append(r.request.url),r.abort()))
  page.route('**/api/google/**',lambda r:r.continue_())
  page.goto('http://127.0.0.1:5173/')
  page.wait_for_url(origin+'/**')
  try:
   page.click('[data-lang=es]')
   assert page.evaluate('document.documentElement.scrollWidth')<=width
   def play(role):
    page.fill('#practice-gross','15001')
    page.click('[data-demo-role='+role+']')
    page.click('#practice-act')
    if role=='merchant':
     expect(page.locator('#practice-proof')).to_contain_text('1 ·')
     page.click('#practice-act')
    expect(page.locator('#practice-state')).to_contain_text('completa')
    expect(page.locator('#practice-totals')).to_contain_text('14851')
    page.click('#practice-close')
   for role in ['customer','merchant','relayer']:play(role)
   def login():
    page.click('#fixture')
    page.click('#account-access')
    page.wait_for_selector('#access-address:visible')
    a=page.inner_text('#access-address');assert a.startswith('addr_test1v')
    page.click('#close-access')
    return a
   a=login()
   dev.send('Storage.clearDataForOrigin',dict(origin=origin,storageTypes='indexeddb,local_storage,session_storage'))
   page.reload();assert login()==a
   page.click('[data-lang=es]');play('merchant')
   page.select_option('#journey-mode','live')
   page.click('[data-demo-role=customer]')
   expect(page.locator('#role-demo-availability')).to_contain_text('Operador')
   assert not requests and not errors,(requests,errors)
   def provider(r):
    path=r.request.url.split('/')[-1]
    if path=='genesis': data=[dict(networkid='Testnet',networkmagic='1')]
    elif path=='tip':data=[dict(block_time=int(time.time()))]
    elif path=='address_info':
     assert r.request.post_data_json['_addresses']==[a]
     data=[dict(address=a,utxo_set=[dict(tx_hash='ab'*32,tx_index=i,asset_list=[],value=v) for i,v in enumerate(['20000000','5000000'])])]
    else:
     requests.append(path);r.abort();return
    r.fulfill(json=data)
   page.route('**/api/koios/**',provider)
   page.click('#account-access');page.click('#personal-connect')
   expect(page.locator('#wallet')).to_contain_text(a,timeout=15000)
   assert not requests and not errors,(requests,errors)
   print('PASS',width,'three roles, mocked GIS, signed JWT and loopback issuer, same address after storage reset, no network submission')
  except Exception:
   print(errors,page.inner_text('body')[-550:],page.evaluate('document.documentElement.scrollWidth'))
   raise
  page.close()
 b.close()
 proc.terminate()
 proc.wait()
