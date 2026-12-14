"""Optional local workerd test. Verify npm archive and binary, including Windows download fallback."""
import base64,hashlib,io,os,platform,shutil,subprocess as sp,tarfile,tempfile,time,urllib.request,urllib.error
from pathlib import Path
HERE=Path(__file__).resolve().parent
url='https://registry.npmjs.org/@cloudflare/workerd-linux-64/-/workerd-linux-64-1.20261211.1.tgz'
digest='396071fc6c2e9b38303853ac4ca83352b98d1563c3db7b19e74aead7243b5f5e'
if platform.machine()!='x86_64' or platform.system()!='Linux':raise SystemExit('Requires Linux x86_64')
binary=Path.home()/'.cache/merchant-lab'/digest/'workerd'
if not binary.exists():
 binary.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
 for client in ('curl','curl.exe'):
  if not shutil.which(client):continue
  r=sp.run([client,'-q','-fsS','--proto','=https','--max-time','150','--connect-timeout','12',url],capture_output=True)
  if r.returncode:continue
  if base64.b64encode(hashlib.sha512(r.stdout).digest()).decode()!='yKgtx8aOxOEKI1M0Oiisq7Yt2EkW6sDOnrATwPi5O+Qo19rPLLLxEEz+8FC8taWOHgjdNbM+QoC1pXtE0TYjYA==':raise SystemExit('Archive integrity failure')
  with tarfile.open(fileobj=io.BytesIO(r.stdout),mode='r:gz') as t:
   data=t.extractfile('package/bin/workerd').read()
  if hashlib.sha256(data).hexdigest()!=digest:raise SystemExit('Binary integrity failure')
  with binary.open('xb') as f:f.write(data)
  binary.chmod(0o700)
  break
if binary.is_symlink() or not binary.is_file() or hashlib.sha256(binary.read_bytes()).hexdigest()!=digest:raise SystemExit('No verified workerd')
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
with sp.Popen([binary,'serve','worker.capnp'],cwd=HERE,env={'PATH':'/usr/bin:/bin'}) as proc:
 try:
  for i in range(50):
   if proc.poll()!=None:raise SystemExit('worker did not start')
   try:
    with opener.open('http://127.0.0.1:18789/',b'{"num":60000}',timeout=2) as r:
     if r.read()!=b'[2,2,2,2,2,3,5,5,5,5]':raise SystemExit('bad result')
    break
   except urllib.error.HTTPError:raise
   except urllib.error.URLError:time.sleep(.1)
  else:raise SystemExit('timeout')
  try:opener.open('http://127.0.0.1:18789/',b'{"num":60001}',timeout=2)
  except urllib.error.HTTPError as e:
   if e.code!=400:raise
  else:raise SystemExit('bounds test failed')
  print('PASS local workerd ES module and bounds. No Marlin network execution.')
 finally:proc.terminate()
