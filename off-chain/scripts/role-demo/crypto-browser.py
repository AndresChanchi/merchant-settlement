"""Build a private test entry outside the release and run it in two clean contexts."""
import json,os,tempfile,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit

with tempfile.TemporaryDirectory() as directory:
 root=Path(directory).resolve()
 subprocess.run(['node','scripts/role-demo/crypto-check.mjs',str(root)],check=True)
 expected=json.loads((root/'vectors.json').read_text())
 site='https://fixture.invalid/merchant/'
 def serve(r):
  if not r.request.url.startswith(site):return r.abort()
  if r.request.url==site:return r.fulfill(content_type='text/html',body='<script type="module" src="./probe.js"></script>')
  p=(root/urlsplit(r.request.url).path.removeprefix('/merchant/')).resolve()
  if root not in p.parents or p.suffix!='.js' or not p.is_file():return r.abort()
  r.fulfill(path=p)
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
  def probe(code):
   ctx=browser.new_context()
   try:
    ctx.route('**/*',serve)
    page=ctx.new_page()
    page.on('pageerror',lambda e:print('Probe error',e.name))
    page.goto(site)
    page.wait_for_function("typeof window.probe==='function'",timeout=12000)
    return page.evaluate('c=>window.probe(c)',code)
   finally:ctx.close()
  a=probe(None)
  b=probe(a['code'])
  if b.pop('recovered')!=a['address'] or b!=expected:raise RuntimeError('Crypto mismatch')
  browser.close()
  print('PASS independent MS1 recovery, native PBKDF2 and addresses, Mesh transaction, Ed25519 and synthetic CIP-30 transports')
