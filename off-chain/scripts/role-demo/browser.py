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
from urllib.parse import parse_qs,urlsplit,urlencode
import hashlib,re
origin='http://localhost:5173'
records=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
 for width in (360,1280):
  context=browser.new_context(viewport={'width':width,'height':840})
  errors=[]
  auth={}
  sponsor_calls=[]
  sponsor_pool='a'*64+'.0'
  def route(r):
   u=urlsplit(r.request.url)
   headers={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization, content-type','access-control-allow-methods':'GET, POST, OPTIONS'}
   if r.request.method=='OPTIONS':
    return r.fulfill(status=204,headers=headers)
   if u.port==5175 and u.path in ('/claim','/status'):
    assert os.environ.get('SPONSOR_BROWSER_TEST')
    payload=r.request.post_data_json
    assert payload['pool']==sponsor_pool and payload['address'].startswith('addr_test1v')
    assert set(payload)==({'pool','address','slot'} if u.path=='/claim' else {'pool','address'})
    if u.path=='/claim':
     assert payload['slot']==1 and not sponsor_calls
     sponsor_calls.append(payload)
     data=dict(pool=sponsor_pool,state='pending',count=1,next=None,hash='c'*64)
    elif sponsor_calls:data=dict(pool=sponsor_pool,state='confirmed',count=1,next=2,hash='c'*64)
    else:data=dict(pool=sponsor_pool,state='ready',count=0,next=1)
    return r.fulfill(json=data,headers=headers)
   if u.hostname=='accounts.google.com':
    auth.update({k:v[0] for k,v in parse_qs(u.query).items()})
    assert auth['redirect_uri']==origin+'/auth/callback.html'
    dest=auth['redirect_uri']+'?'+urlencode(dict(state=auth['state'],code='fixture'))
    if auth['response_type']=='id_token':
     dest=auth['redirect_uri']+'#'+urlencode(dict(state=auth['state'],id_token=token(auth['client_id'],auth['nonce'])))
    return r.fulfill(content_type='text/html',body='<script>location.replace('+json.dumps(dest)+')</script>')
   if u.hostname=='oauth2.googleapis.com':
    fields=parse_qs(r.request.post_data)
    assert fields['client_secret']==['test-public']
    assert enc(hashlib.sha256(fields['code_verifier'][0].encode()).digest())==auth['code_challenge']
    data=dict(access_token='test',scope=auth['scope'],id_token=token(auth['client_id'],auth['nonce']))
   elif u.path.endswith('/certs'):data={'keys':[jwk]}
   elif u.path.startswith('/upload/'):
    assert not records
    records.append(json.loads(re.findall(r'\{"version":1,.*?\}',r.request.post_data)[0]))
    data={'id':'one'}
   elif 'alt=media' in u.query:data=records[0]
   elif 'drive/v3/files' in u.path:data={'files':[{'id':'one'}] if records else []}
   elif u.hostname=='preprod.koios.rest' and r.request.method=='OPTIONS':return r.fulfill(status=204,headers=headers)
   elif u.path.endswith('/tip'):data=[dict(block_time=int(time.time()))]
   elif u.path.endswith('/genesis'):data=[dict(networkid='Testnet',networkmagic='1')]
   elif u.path.endswith('/address_info'):
    outputs=[dict(tx_hash='c'*64,tx_index=i,value=str(n*1000000),asset_list=[]) for i,n in enumerate((7,5))] if sponsor_calls else []
    if r.request.post_data_json['_addresses'][0]=='addr_test1wrqgtwuvp6ykzn3u6uyvensgmuztsrc6nfp4887jnntyh6ghmurk3':
     outputs=[dict(tx_hash='e'*64,tx_index=0,value='510000000',asset_list=[dict(policy_id='c085bb8c0e89614e3cd708ccce08df04b80f1a9a43539fd29cd64be9',asset_name='706f6f6c',quantity='1')],inline_datum={'bytes':'80'})]
    if r.request.post_data_json['_addresses'][0]=='addr_test1wpvj9znxu9s6nhzlg6qm8erwy267teejhq647nr0ye8sldgjvzzxj':
     outputs=[dict(tx_hash='d'*64,tx_index=0,value='23000000',asset_list=[dict(policy_id='59228a66e161a9dc5f4681b3e46e22b5e5e732b8355f4c6f264f0fb5',asset_name='706f6f6c',quantity='1')],inline_datum={'bytes':'80'})]
    if r.request.post_data_json['_addresses'][0]=='addr_test1wpu6y7e6fq78pdxczmu7687tu7nlkklpcr4yh49pdcrt4ks5tt75w':
     outputs=[dict(tx_hash='f'*64,tx_index=0,value='1500000',asset_list=[dict(policy_id='79a27b3a483c70b4d816f9ed1fcbe7a7fb5be1c0ea4bd4a16e06bada',asset_name='73657474696e6773',quantity='1')],inline_datum={'bytes':'d87980'})]
    data=[dict(address=r.request.post_data_json['_addresses'][0],utxo_set=outputs)]
   elif u.path.startswith('/api/'):errors.append(u.path);return r.abort()
   else:return r.continue_()
   r.fulfill(json=data,headers=headers)
  context.route('**/*',route)
  page=context.new_page()
  page.on('pageerror',lambda error:errors.append(str(error)))
  page.set_default_timeout(15000)
  page.add_init_script("window.cardano={lace:{enable:()=>new Promise(()=>{}),name:'Lace'}}")
  page.goto(origin)
  page.click('#locale')
  page.click('[data-lang=es]')
  assert page.locator('nav a:visible').count()==5
  page.wait_for_timeout(550)
  page.screenshot(path='/tmp/merchant-'+str(width)+'.png',full_page=True)
  assert page.evaluate("document.documentElement.scrollWidth")<=width
  assert not page.is_visible('#funding')
  page.click('#lookup')
  expect(page.locator('#view-stores')).to_be_visible()
  assert not page.locator('#directory-list a,#directory-list article').count()
  page.click('#return-home')
  page.click('#try-now')
  page.click('[data-demo-role=customer]')
  page.click('#practice-act')
  page.click('#practice-close')
  page.click('#account-access')
  page.click('#wallet-list button')
  page.click('#cancel-login')
  assert page.is_visible('.google-entry')
  page.evaluate("window.originalOpen=window.open;window.open=()=>({closed:true,close(){},location:{replace(){}}})")
  page.click('.google-entry')
  page.wait_for_selector('.google-entry:visible')
  assert 'cerrada' in page.inner_text('#login-info')
  page.evaluate('window.open=window.originalOpen')
  page.click('.google-entry')
  page.click('#new-device')
  recovery=page.input_value('#device-code')
  page.click('#saved-device')
  page.wait_for_selector('#access-address:visible')
  device=page.inner_text('#access-address')
  assert auth['scope']=='openid email profile' and device.startswith('addr_test1v')
  if os.environ.get('SPONSOR_BROWSER_TEST'):
   expect(page.locator('#pool-summary')).to_contain_text('23 tADA',timeout=20000)
   page.evaluate('delete window.cardano')
   page.click('#top-up')
   expect(page.locator('#fund-result')).to_contain_text('pendiente',timeout=20000)
   page.click('#fund-back')
   page.keyboard.press('Escape')
   expect(page.locator('#status')).to_contain_text('Cardano confirmó',timeout=20000)
   expect(page.locator('#statusbar')).to_be_visible()
   expect(page.locator('#account-access')).to_contain_text('12 tADA')
   page.click('#pool-open')
   expect(page.locator('#give')).to_have_attribute('max','507')
   page.check('#v2')
   page.fill('#give','1000')
   expect(page.locator('#pool-fund')).to_contain_text('1010')
   page.fill('#give','1025')
   expect(page.locator('#pool-fund')).to_be_disabled()
   page.keyboard.press('Escape')
   page.click('#sell')
   expect(page.locator('#use-deployment')).to_be_enabled(timeout=20000)
   expect(page.locator('#wallet-balance')).to_have_text('12.000000')
   page.click('#use-deployment')
   expect(page.locator('#profiles')).to_be_visible(timeout=15000)
   expect(page.locator('#overview-cards')).to_contain_text('Borradores')
   page.locator('#profiles button').first.click()
   expect(page.locator('#customer')).to_have_value(re.compile('addr_test1v.*'))
   avatar=page.input_value('#customer')
   assert avatar!=device
   page.locator('#profiles button').last.click()
   expect(page.locator('#customer')).not_to_have_value(avatar)
   page.locator('#profiles button').first.click()
   expect(page.locator('#customer')).to_have_value(avatar)
   assert page.evaluate("document.documentElement.scrollWidth")<=width
   page.screenshot(path='/tmp/workspace17-'+str(width)+'.png')
   expect(page.locator('#mint')).to_be_enabled()
   page.fill('#customer',device)
   assert not page.locator('#profiles [aria-pressed=true]').count()
   page.click('#account-access')
   page.click('#top-up')
   expect(page.locator('#fund-result')).to_contain_text('Cardano confirmó',timeout=20000)
   expect(page.locator('#sponsor-claim')).to_contain_text('segunda ayuda')
   assert len(sponsor_calls)==1 and not page.is_visible('#pool-fund')
   page.keyboard.press('Escape')
   page.click('#account-access')
   page.click('#top-up')
   expect(page.locator('#fund-result')).to_contain_text('Cardano confirmó',timeout=15000)
   assert len(sponsor_calls)==1
   page.keyboard.press('Escape')
  other=context.new_page()
  other.goto(origin+'/?pool='+sponsor_pool+'#setup' if os.environ.get('SPONSOR_BROWSER_TEST') else origin+'/#overview')
  if os.environ.get('SPONSOR_BROWSER_TEST'):
   expect(other.locator('#mint')).to_be_enabled(timeout=15000)
   expect(other.locator('#workspace-connect')).to_be_hidden()
   other.click('#new-store')
   expect(other.locator('#use-deployment')).to_be_enabled()
   other.select_option('#books',index=0 if other.locator('#books option').first.get_attribute('value').endswith('home') else 1)
   expect(other.locator('#mint')).to_be_enabled()
  expect(other.locator('#account-access')).to_contain_text('Google')
  other.click('#account-access')
  expect(other.locator('#access-address')).to_have_text(device)
  other.click('#top-up')
  other.click('#fund-back')
  assert other.is_visible('#personal-pay')
  other.close()
  page.reload()
  expect(page.locator('#account-access')).to_contain_text('Google')
  page.click('#account-access')
  expect(page.locator('#access-address')).to_have_text(device)
  page.click('#logout-access')
  page.wait_for_selector('#account-access')
  page.click('#account-access')
  page.wait_for_selector('.google-entry:visible')
  if os.environ.get('PUBLIC_BROWSER_TEST'):
   assert auth['response_type']=='id_token' and not page.is_visible('#drive-entry') and not errors
   fresh=browser.new_context(viewport={'width':width,'height':900})
   fresh.route('**/*',route)
   second=fresh.new_page()
   second.goto(origin+'/?pool=v2-0b425857adce2db49d4a8e7e4e4de16458420fc962526a0c0bdd39e2c6bed41e.1')
   second.click('#account-access')
   second.click('.google-entry')
   second.fill('dialog[open] input[placeholder="MS1.…"]',recovery)
   second.click('#recover-device')
   expect(second.locator('#access-address')).to_have_text(device,timeout=15000)
   expect(second.locator('#account-access')).to_contain_text('12 tADA',timeout=20000)
   second.click('#top-up')
   expect(second.locator('#reserve-status')).to_contain_text('510 tADA',timeout=15000)
   expect(second.locator('#direct-wallet')).to_contain_text('24',timeout=15000)
   assert not second.evaluate('!!window.cardano')
   second.click('#invite-title')
   expect(second.locator('#invite-act')).to_be_visible()
   fresh.close()
   print('PASS public ID token and independent browser recovery',width)
   context.close()
   continue
  page.click('#legacy-recovery summary')
  page.click('#drive-entry')
  try:page.wait_for_selector('#access-address:visible')
  except Exception:
   print(errors,page.locator('#login-info').inner_text())
   raise
  address=page.inner_text('#access-address')
  assert address.startswith('addr_test1v')
  assert device!=address and 'drive.appdata' in auth['scope']
  if width==360:first=address
  else:assert first==address
  expect(page.locator('#balance')).to_contain_text('Sin fondos',timeout=12000)
  page.click('#top-up')
  assert page.is_visible('#faucet') and not page.is_visible('#pool-fund') and not page.locator('#pool-request').count()
  assert not page.locator('#by-code').count()
  page.keyboard.press('Escape')
  page.click('#buy')
  page.wait_for_selector('#bill-url')
  assert page.is_visible('nav [data-view=treasury]')
  manual=context.new_page()
  manual.add_init_script("window.cardano={eternl:{enable(){},name:'Eternl'}}")
  manual.goto(origin+'/?pool='+sponsor_pool+'#overview')
  expect(manual.locator('#pool-summary')).to_contain_text('23 tADA')
  manual.click('#account-access')
  manual.click('.google-entry')
  manual.wait_for_selector('#access-address:visible')
  manual.click('#top-up')
  expect(manual.locator('#direct-wallet')).to_contain_text('Eternl')
  assert not manual.is_visible('#pool-fund')
  manual.close()
  assert not errors,errors
  print('PASS',width,'login cancellation, practice, Google PKCE, recovery and funding')
  context.close()
 browser.close()
