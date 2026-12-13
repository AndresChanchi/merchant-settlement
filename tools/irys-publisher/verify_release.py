#!/usr/bin/env python3
"""Read-only Irys gateway verification; never funds, signs or uploads."""
import argparse, hashlib, json, re, subprocess, sys
from pathlib import Path
from urllib.parse import urlsplit, urljoin
import publisher as p

GATEWAYS=('https://testnet-gateway.irys.xyz','https://gateway.irys.xyz')
MIME={'.html':{'text/html'},'.js':{'application/javascript','text/javascript','application/ecmascript'},'.css':{'text/css'},'.svg':{'image/svg+xml'}}

def require(ok,msg):
    if not ok: raise ValueError(msg)

def fetch(url,limit):
    result=subprocess.run(['curl','-q','-sS','--location','--max-redirs','5','--proto','=https','--proto-redir','=https','--connect-timeout','8','--max-time','35','--max-filesize',str(limit),'--header','Accept-Encoding: identity','--write-out','\n%{http_code}\n%{content_type}\n%{url_effective}',url],capture_output=True,timeout=40)
    require(result.returncode==0,f'curl exit {result.returncode}')
    raw,status,mime,effective=result.stdout.rsplit(b'\n',3)
    require(status==b'200','HTTP '+status.decode('ascii','replace'))
    effective=effective.decode('ascii');u=urlsplit(effective)
    require(u.scheme=='https' and u.hostname and not u.username and not u.password,'Invalid effective URL')
    return raw,mime.decode('ascii','replace').split(';')[0].strip().lower(),effective

def exact(url,f,get=fetch):
    data,mime,effective=get(url,f['bytes']+1)
    require(len(data)==f['bytes'] and hashlib.sha256(data).hexdigest()==f['sha256'],'SHA-256 or length mismatch')
    require(mime in MIME[Path(f['path']).suffix],'Unexpected MIME: '+mime)
    return effective

def journal_data(record,journal):
    require(journal.get('schema')=='merchant-irys-upload-v1' and journal.get('sourceRevision')==record['sourceRevision'],'Wrong upload journal/revision')
    require(re.fullmatch(r'0x[0-9a-f]{40}',journal.get('publisher','')),'Invalid publisher')
    items=journal.get('items',{}); names={f['path'] for f in record['files']}
    require(isinstance(items,dict) and set(items)<=names and all(isinstance(v,dict) and p.valid_item_id(v.get('id')) for v in items.values()),'Invalid item inventory')
    mid=journal.get('manifestId')
    if journal.get('state')=='uploaded':
        require(set(items)==names and p.valid_item_id(mid) and not journal.get('pending'),'Incomplete uploaded journal')
    elif journal.get('state')=='uploading' and journal.get('pending')=='manifest':
        require(set(items)==names and p.valid_item_id(journal.get('pendingId')),'Incomplete manifest attempt')
        mid=journal['pendingId']
    else:
        require(journal.get('state')=='uploading','Unknown upload state')
        mid=None
    return mid,items

def verify(folder, get=fetch):
    record=p.checked(folder)
    jp=folder.with_name(folder.name+'.upload.json')
    require(jp.is_file(),'No upload journal: prepare/build alone do not prove publication. Inspect original terminal; do not fund or upload blindly.')
    j=json.loads(jp.read_text());mid,items=journal_data(record,j)
    print('Build:',record['sourceRevision'],'files:',len(record['files']),'accepted item IDs:',len(items),'journal:',j['state'],'pending:',j.get('pending','none'),flush=True)
    if not mid:
        print('No manifest ID available. Partial upload; preserve journal. Never replay an ambiguous upload.',file=sys.stderr)
    for gateway in GATEWAYS:
        if not mid: break
        base=gateway+'/'+mid+'/'
        try:
            index=next(f for f in record['files'] if f['path']=='index.html')
            root=exact(base,index,get)
            require(urlsplit(root).path.endswith('/'),'Effective entry lacks trailing slash; relative assets/callback may fail')
            results={}
            for f in record['files']:
                effective=exact(urljoin(root,f['path']),f,get)
                results[f['path']]=effective
                print('PASS',f['path'],flush=True)
            callback=urljoin(root,'auth/callback.html')
            require('auth/callback.html' in results,'Missing OAuth callback')
            # The actual callback URL must stay on the same origin as the entry page.
            o=urlsplit(root);c=urlsplit(results['auth/callback.html'])
            require((o.scheme,o.netloc)==(c.scheme,c.netloc),'Callback redirects across origins')
            evidence={'schema':'merchant-irys-testnet-release-v1','sourceRevision':record['sourceRevision'],'paymentChainId':421614,'node':p.NODE,'publisher':j['publisher'],'manifestId':mid,'url':base,'effectiveUrl':root,'googleOrigin':o.scheme+'://'+o.netloc,'googleCallback':callback,'files':[dict(f,id=items[f['path']]['id']) for f in record['files']],'gatewayVerified':True,'browserAcceptance':False,'uploadJournalState':j['state']}
            print(json.dumps(evidence,indent=2));return evidence
        except (ValueError,OSError,subprocess.SubprocessError) as e:
            print('Gateway incomplete:',gateway,str(e),file=sys.stderr,flush=True)
    # Distinguish data-item visibility from manifest routing; never infer completion.
    for f in record['files']:
        item=items.get(f['path'])
        if not item: continue
        try:
            exact(GATEWAYS[0]+'/'+item['id'],f,get)
            print('DIRECT PASS',f['path'],flush=True)
        except (ValueError,OSError,subprocess.SubprocessError) as e:
            print('DIRECT UNKNOWN',f['path'],str(e),file=sys.stderr,flush=True)
    raise ValueError('No complete gateway route verified; preserve all records and retry only this read-only command. No new upload.')

def main():
    ap=argparse.ArgumentParser();ap.add_argument('folder',type=Path);args=ap.parse_args()
    folder=args.folder.expanduser().resolve();evidence=verify(folder)
    dest=folder.with_name(folder.name+'.gateway-check.json')
    if dest.exists():
        require(json.loads(dest.read_text())==evidence,'Existing verification differs; keep both records and investigate')
    else:p.write_new(dest,evidence)
    print('Verification record:',dest)
if __name__=='__main__':
    try:main()
    except (ValueError,KeyError,OSError,subprocess.SubprocessError) as e:sys.exit('[STOP] '+str(e))
