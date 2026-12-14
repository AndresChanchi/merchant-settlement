"""WSL operator. Requires Oasis CLI v0.25.0. Testnet only."""
import os,sys,subprocess as sp,re,shutil,hashlib,tempfile,json,getpass
from pathlib import Path

HERE=Path(__file__).resolve().parent
HOME=Path.home()/'merchant-tools'
LAB=HOME/'rofl-merchant-preprod'
CLI=HOME/'oasis-0.25.0/bin/oasis'
ACCOUNT='merchant-rofl'
PROVIDER='oasis1qp2ens0hsp7gh23wajxa4hpetkdek3swyyulyrmz'
BANK='addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62'
PUBLIC='491bd3d53f8e08b7a9ab2e1f889e7c7ccf5eab5064f63ccebaf92ee2520c93aa'
NET=['--network','testnet','--paratime','sapphire']
DEP=['--deployment','testnet']
def check(ok,msg):
    if not ok:raise SystemExit('STOP '+msg)
def run(*args,cwd=None,capture=False,stdin=None,env=None):
    return sp.run(args,check=True,cwd=cwd,env=env,input=stdin,stdout=sp.PIPE if capture else None).stdout
def oasis(*args,**kw):
    return run(str(CLI),*args,**kw)
def rofl(*args,**kw):
    return oasis('rofl',*args,cwd=LAB,**kw)
def market():
    data=json.loads(oasis('rofl','provider','show',PROVIDER,*NET,'--format','json',capture=True))
    check(data['address']==PROVIDER,'Unexpected provider')
    offer=next((o for o in data['offers'] if o.get('metadata',{}).get('net.oasis.scheduler.offer')=='playground_short'),None)
    check(offer,'No playground_short')
    price=int(offer['payment']['native']['terms']['1'])
    print('OPF Testnet',offer['id'],'hour',price/10**18,'TEST','capacity',offer['capacity'],'additional gas and registration excluded')
    return price,offer['capacity']
def confirm(s):
    check(input('Type '+s+' to authorize this operation, Enter cancels > ')==s,'Cancelled')
def pinned():
    manifest=(LAB/'rofl.yaml').read_text()
    check(re.findall(r'(?m)^ +network: (\S+)',manifest)==['testnet'] and re.findall(r'(?m)^ +paratime: (\S+)',manifest)==['sapphire'],'Require exactly one Sapphire Testnet deployment')
    ids=re.findall(r'(?m)^ +app_id: (rofl1[a-z0-9]+)',manifest)
    check(len(ids)==1 and ids[0]==(LAB/'app.id').read_text().strip(),'Check app ID')
    return ids[0]
def identity():
    orcs=list(LAB.glob('*.orc'))
    check(len(orcs)==1,'Expected one ORC')
    ids=set(rofl('identity',orcs[0].name,capture=True).decode().split())
    check(len(ids)==1,'Expected one enclave identity')
    return ids
def active(replicas=True):
    app=pinned()
    state=json.loads(oasis('rofl','show',app,*NET,'--format','json',capture=True))
    check(state['app']['id']==app and set(state['app']['policy']['enclaves'])==identity(),'App or enclave allowlist mismatch')
    print('PASS local ORC and on-chain enclave policy',app)
    if replicas:check(any(x['app']==app for x in state.get('replicas') or []),'No active replica yet')
def endpoint():
    active()
    report=rofl('machine','show',*DEP,capture=True).decode()
    urls=set(re.findall(r'https://p8080\.m[0-9]+\.[a-z0-9.-]+\.rofl\.app(?=\s|$)',report))
    check(len(urls)==1,'Expected a single default HTTPS port 8080 in machine show')
    return urls.pop()+'/api/v0'
def probe(base):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b=p.chromium.launch()
        try:
            page=b.new_page()
            page.route('http://localhost:5173/',lambda route:route.fulfill(content_type='text/html',body='<html></html>'))
            page.goto('http://localhost:5173/')
            result=page.evaluate("""async ([base,bank])=>{
              async function get(path){
                const r=await fetch(base+path,{credentials:'omit',redirect:'error',signal:AbortSignal.timeout(25000)});
                if(!r.ok)throw Error('Read failed '+r.status);
                return r.json()
              }
              if((await get('/genesis')).network_magic!==1)throw Error('Not Preprod');
              const rows=await get('/addresses/'+bank+'/utxos?page=1');
              return rows.filter(x=>x.address===bank&&x.amount?.length===1&&x.amount[0].unit==='lovelace'&&x.amount[0].quantity==='100300000'&&!x.inline_datum&&!x.data_hash&&!x.reference_script_hash).length
            }""",[base,BANK])
            print('PASS Chromium localhost origin, Preprod, eligible on page 1',result,base)
            check(result>0,'No eligible grant on first page')
        finally:b.close()
def preview(base):
    client=None
    for f in (HOME/'irys-grants-256ce5a9e5af/assets').glob('*.js'):
        if f.is_symlink() or f.stat().st_size>10000000:continue
        for c in re.findall(rb'\b[A-Za-z0-9_-]{1,180}\.apps\.googleusercontent\.com',f.read_bytes()):
            if hashlib.sha256(c).hexdigest().startswith('b8c458be8e5083d0'):client=c.decode()
    check(client,'Missing pinned public Google ID from previous Irys build')
    env={k:v for k,v in os.environ.items() if k in ['HOME','PATH','USER','LANG','TERM','TMPDIR','XDG_CONFIG_HOME','XDG_CACHE_HOME','MISE_DATA_DIR']}
    env.update(VITE_GOOGLE_CLIENT_ID=client,VITE_SAPPHIRE_CONTRACT='0x3C89C9790c8777266510A847e055Ab6c2Ae71Aaa',VITE_SAPPHIRE_PUBKEY=PUBLIC,VITE_PUBLIC_PREPROD_ENDPOINT=base,VITE_LOCAL_DEMETER='0',VITE_LOCAL_KOIOS='0',VITE_ROLE_RUNNER='0',VITE_GOOGLE_CLIENT_SECRET='',DEMETER_API_KEY='',VITE_SPONSOR_URL='',VITE_COMMUNITY_POOL='v2-0b425857adce2db49d4a8e7e4e4de16458420fc962526a0c0bdd39e2c6bed41e.1')
    with tempfile.TemporaryDirectory(prefix='merchant-preview-',dir=HOME) as tmp:
        top=Path(tmp)
        run('git','verify-commit','HEAD')
        run('git','archive','--format=tar','-o',str(top/'source.tar'),'HEAD')
        run('tar','-xf','source.tar',cwd=top)
        check(not list((top/'off-chain/frontend').glob('.env*local*')),'Unexpected local config')
        run('mise','trust',cwd=top,env=env)
        run('mise','exec','--','just','build-frontend',cwd=top,env=env)
        data=b''.join(f.read_bytes() for f in (top/'off-chain/frontend/dist').rglob('*') if f.is_file())
        check(all(x.encode() in data for x in [base,client,PUBLIC]),'Missing public pin')
        check(not any(x in data for x in [b'GOCSPX-',b'BEGIN PRIVATE KEY',b'CANARY_26']),'Unexpected credential marker')
        print('LOCAL GRANT REHEARSAL ONLY http://localhost:5173/  No Irys upload.',flush=True)
        run('mise','exec','--','node','node_modules/vite/bin/vite.js','preview','frontend','--config','frontend/vite.config.ts','--host','127.0.0.1','--port','5173','--strictPort',cwd=top/'off-chain',env=env)
def main(cmd):
    os.umask(0o077)
    if cmd=='market':return market()
    if cmd=='receipt':
        import receipt
        return receipt.verify(input('Public Cardano transaction hash > ').strip(),input('Expected public addr_test1v address > ').strip())
    if cmd=='wallet':
        confirm('NEW LOCAL WALLET')
        oasis('wallet','create',ACCOUNT,'--file.algorithm','secp256k1-bip44')
        return oasis('wallet','show',ACCOUNT)
    if cmd=='balance':return oasis('account','show','--account',ACCOUNT,*NET)
    if cmd=='image':
        tag=input('Public OCI image tag, e.g. ghcr.io/yourname/merchant-rofl:v1 > ').strip()
        check(re.fullmatch(r'(ghcr\.io|docker\.io)/[a-z0-9_-]+/[a-z0-9_.-]+:[a-z0-9_.-]+',tag),'Bad image name')
        run('docker','build','--platform','linux/amd64','--tag',tag,'.',cwd=HERE)
        print('After review only, make the image publicly pullable. Run manually:')
        print('docker push',tag)
        print('docker image inspect --format="{{index .RepoDigests 0}}"',tag)
        return
    if cmd=='init':
        check(not LAB.exists(),'Existing state preserved')
        image=input('Public image with immutable digest > ').strip()
        check(re.fullmatch(r'(ghcr\.io|docker\.io)/[a-z0-9_-]+/[a-z0-9_.-]+@sha256:[0-9a-f]{64}',image),'Expected full OCI digest')
        run('docker','pull','--platform','linux/amd64',image)
        local=hashlib.sha256((HERE/'gateway.py').read_bytes()).hexdigest()
        # Check the actual file without starting a container.
        cid=run('docker','create','--platform','linux/amd64',image,capture=True).decode().strip()
        try:
            with tempfile.TemporaryDirectory() as d:
                run('docker','cp',cid+':/app/gateway.py',d)
                check(hashlib.sha256((Path(d)/'gateway.py').read_bytes()).hexdigest()==local,'Image code mismatch')
        finally:run('docker','rm',cid)
        oasis('rofl','init',LAB.name,'-y',cwd=HOME)
        (LAB/'compose.yaml').write_text((HERE/'compose.template').read_text().replace('IMAGE_DIGEST',image))
        print('Local manifest only',LAB)
        return
    check((LAB/'rofl.yaml').is_file(),'Run init first')
    if cmd=='register':
        check(not (LAB/'registration.started').exists() and 'app_id: rofl1' not in (LAB/'rofl.yaml').read_text(),'Inspect prior registration, never repeat blindly')
        market()
        confirm('REGISTER TESTNET')
        (LAB/'registration.started').touch(exist_ok=False)
        rofl('create',*NET,'--account',ACCOUNT,*DEP)
        ids=re.findall(r'(?m)^ +app_id: (rofl1[a-z0-9]+)',(LAB/'rofl.yaml').read_text())
        check(len(ids)==1,'Review manifest after creation')
        (LAB/'app.id').write_text(ids[0]+'\n')
        print('Registered',pinned())
        return
    pinned()
    if cmd=='build':
        rofl('build','--only-validate',*DEP)
        rofl('build',*DEP)
        print('Local enclave',identity())
    elif cmd=='policy':
        print('Local enclave',identity())
        confirm('UPDATE POLICY')
        rofl('update',*DEP,'--account',ACCOUNT)
        active(False)
    elif cmd=='secret':
        active(False)
        check(sys.stdin.isatty(),'Use private interactive terminal')
        import gateway as g
        key=getpass.getpass('Demeter Preprod port key (hidden, never MS1) > ').strip()
        check(re.fullmatch('[A-Za-z0-9_-]{12,256}',key) and not key.startswith('MS1'),'Unexpected key')
        status,data=g.upstream(key,'GET','/api/v0/genesis',None)
        check(status==200 and json.loads(data).get('network_magic')==1,'Demeter genesis failed')
        rofl('secret','set','DEMETER_API_KEY','-',*DEP,stdin=key.encode())
        check(key.encode() not in (LAB/'rofl.yaml').read_bytes(),'Unexpected plaintext in manifest')
        print('Local encrypted configuration only. Run update next.')
    elif cmd=='update':
        active(False)
        check('name: DEMETER_API_KEY' in (LAB/'rofl.yaml').read_text(),'Missing encrypted configuration')
        confirm('UPDATE ENCRYPTED CONFIG')
        rofl('update',*DEP,'--account',ACCOUNT)
        active(False)
        (LAB/'updated.hash').write_text(hashlib.sha256((LAB/'rofl.yaml').read_bytes()).hexdigest())
    elif cmd=='deploy':
        check((LAB/'updated.hash').is_file() and (LAB/'updated.hash').read_text()==hashlib.sha256((LAB/'rofl.yaml').read_bytes()).hexdigest(),'Encrypted configuration must be updated first')
        active(False)
        price,cap=market()
        check(price<=5*10**18 and cap>0,'Offer unavailable or above 5 TEST per hour')
        check(not (LAB/'rental.started').exists(),'Previous deployment attempt. Inspect status.')
        confirm('PUBLISH ORC AND RENT 1 HOUR')
        (LAB/'rental.started').touch(exist_ok=False)
        rofl('deploy',*DEP,'--account',ACCOUNT,'--provider',PROVIDER,'--offer','playground_short','--term','hour','--term-count','1')
    elif cmd=='status':
        rofl('machine','show',*DEP)
        print(endpoint())
    elif cmd in ('probe','preview'):
        base=endpoint()
        probe(base)
        if cmd=='preview':preview(base)
    else:raise SystemExit('Unknown action')
if __name__=='__main__':
    try:main(sys.argv[1])
    except (Exception,KeyboardInterrupt) as e:sys.exit('STOP '+type(e).__name__+' — inspect current state before retrying. No automatic retry.')
