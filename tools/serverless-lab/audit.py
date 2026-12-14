"""Recheck only the known public historical build. Never change its evidence."""
import json,sys,concurrent.futures
from pathlib import Path
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'tools/irys-publisher'))
import verify_release as check
base='https://z2u6z42fvqz3p3odb7yon5glhuowpszttlhucirtuhffj4jxb4ma.devnet-1.datasprite-cdn.com/EujGbD3JLAthUZshMTRPWzxjEYTNH16ytsVpq9PcKWQF/'
report=json.loads((root/'evidence/verification/irys-ec805da.json').read_text())
files=report['files']
if report['effectiveUrl']!=base or len(files)!=58 or len({f['path'] for f in files})!=58:sys.exit('Unexpected inventory')
def verify(f):
 path=f['path']
 try:
  check.exact(base+path,f)
  if path=='index.html':check.exact(base,f)
  return True
 except Exception as error:
  print(path,str(error)[:90],flush=True)
  return False
with concurrent.futures.ThreadPoolExecutor(4) as pool:
 ok=sum(pool.map(verify,files))
print('Historical static asset checks',ok,'/',len(files),'Browser acceptance remains separate.')
if ok!=len(files):sys.exit(1)
