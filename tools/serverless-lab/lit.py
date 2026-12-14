"""Operator only. Accept only an already sealed ciphertext. Never supply plaintext here."""
from pathlib import Path
import getpass,hashlib,http.client,json,os,re,sys
src=Path(__file__).with_name('availability.js')
def render(pkp,cipher):
 if not re.fullmatch('0x[a-fA-F0-9]{40}',pkp):raise ValueError()
 if not isinstance(cipher,str) or not 64<=len(cipher)<=16384 or not cipher.isascii() or not cipher.isprintable() or cipher.startswith(('MS1','GOCSPX')):raise ValueError()
 return src.read_text().replace('"__PKP__"',json.dumps(pkp)).replace('"__SEALED__"',json.dumps(cipher))
def run():
 os.umask(0o077)
 if not sys.stdin.isatty():sys.exit('Private interactive terminal required')
 folder=Path.home()/'.local/share/merchant-lit-lab'
 path=folder/'read-only.js'
 if sys.argv[1:]==['configure']:
  folder.mkdir(parents=True,exist_ok=True,mode=0o700)
  wallet=input('Dedicated public Lit wallet address 0x... > ').strip()
  value=getpass.getpass('Paste JSON object {"ciphertext":"..."} from Encrypt only. Never API key or MS1 > ')
  code=render(wallet,json.loads(value)['ciphertext'])
  with path.open('x') as f:f.write(code)
  print('Review and authorize exactly this private local file in a dedicated group:',path)
  print('SHA-256',hashlib.sha256(code.encode()).hexdigest())
  return
 if sys.argv[1:]!=['call']:sys.exit('configure | call')
 code=path.read_text()
 digest=hashlib.sha256(code.encode()).hexdigest()
 print('Single metered Lit request. No automatic retries. SHA-256',digest)
 if input('Enter reviewed SHA-256 to approve > ').strip()!=digest:sys.exit('Cancelled')
 key=getpass.getpass('Scoped Lit usage key only. Never owner key, MS1 or Demeter key > ')
 if not key or key.startswith('MS1') or not key.isascii() or not key.isprintable():raise ValueError()
 conn=http.client.HTTPSConnection('api2.chipotle.litprotocol.com',timeout=30)
 try:
  conn.request('POST','/core/v1/lit_action',json.dumps({'code':code,'js_params':None}),{'Content-Type':'application/json','X-Api-Key':key,'X-Privacy-Mode':'true'})
  r=conn.getresponse()
  if r.status!=200:sys.exit('Lit HTTP '+str(r.status))
  if not r.getheader('X-Request-Id','').endswith('_lit_privacy_mode'):sys.exit('Privacy mode unconfirmed')
  obj=json.loads(r.read(65536))
  result=obj['response']
  if isinstance(result,str):result=json.loads(result)
  n=result['eligiblePage1']
  if obj.get('has_error') is not False or result['networkMagic']!=1 or type(n)!=int or not 0<=n<=100:raise ValueError()
  print('Cardano Preprod, page 1 eligible outputs',n)
 finally:conn.close()
if __name__=='__main__':
 try:run()
 except Exception:sys.exit('Check configuration, network, file and usage permissions. No retry. Raw data withheld.')
