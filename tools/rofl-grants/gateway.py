"""Merchant Settlement. Preprod only. Public reads and Sapphire grant submission."""
import hashlib,http.client,json,os,re,sqlite3,ssl,threading,time
from contextlib import closing
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

BANK='addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62'
PUB='491bd3d53f8e08b7a9ab2e1f889e7c7ccf5eab5064f63ccebaf92ee2520c93aa'
HOST='cardano-preprod.blockfrost-m1.dmtr.host'
ORIGINS={'http://localhost:5173','http://127.0.0.1:5173'}
READ=re.compile(r'/api/v0/(?:genesis|blocks/latest|txs/[0-9a-f]{64}|addresses/addr_test1[02-9ac-hj-np-z]{50,110}/utxos(?:/[a-f0-9]{56,120})?(?:\?page=(?:[1-9]|1[0-9]|20))?)')
SUBMIT='/api/v0/tx/submit'
LIMIT=2*1024*1024

def origin_ok(value):
    return value in ORIGINS

def route(method,path):
    return (method=='GET' and bool(READ.fullmatch(path))) or (method=='POST' and path==SUBMIT)

def grant(raw):
    # Match only the existing canonical GrantBody with a single sponsor witness.
    m=re.fullmatch(r'84(a30081825820[0-9a-f]{64}(?:0[0-9a-f]|1[0-7]|18(?:1[89a-f]|[2-f][0-9a-f])|19(?!00)[0-9a-f]{4})018282581d60([0-9a-f]{56})1a05a995c082581d60(?:\2)1a004c4b40021a000493e0)a10081825820'+PUB+r'5840([0-9a-f]{128})f5f6',raw.hex())
    if not m:raise ValueError('body')
    digest=hashlib.blake2b(bytes.fromhex(m[1]),digest_size=32).digest()
    try:Ed25519PublicKey.from_public_bytes(bytes.fromhex(PUB)).verify(bytes.fromhex(m[3]),digest)
    except InvalidSignature:raise ValueError('signature') from None
    return digest.hex()

class Budget:
    def __init__(self,path):
        self.path=path
        with closing(sqlite3.connect(path)) as c:
            c.executescript('CREATE TABLE IF NOT EXISTS counts(k TEXT PRIMARY KEY,w INTEGER,n INTEGER);CREATE TABLE IF NOT EXISTS attempts(id TEXT PRIMARY KEY);')
    def allow(self,cost,tx=None,now=None):
        t=int(time.time()) if now is None else now
        with closing(sqlite3.connect(self.path)) as c:
            c.execute('BEGIN IMMEDIATE')
            if tx and c.execute('SELECT 1 FROM attempts WHERE id=?',(tx,)).fetchone():return False
            limits=[('m',60,120),('d',86400,10000)]
            if tx:limits.extend([('sm',60,4),('sd',86400,40)])
            for k,period,cap in limits:
                w=t//period
                row=c.execute('SELECT w,n FROM counts WHERE k=?',(k,)).fetchone()
                if row and row[0]>w:return False
                n=(row[1] if row and row[0]==w else 0)+cost
                if n>cap:return False
                c.execute('INSERT OR REPLACE INTO counts VALUES(?,?,?)',(k,w,n))
            if tx:c.execute('INSERT INTO attempts VALUES(?)',(tx,))
            c.commit()
            return True

def upstream(key,method,path,body):
    headers={'project_id':key,'Accept':'application/json','User-Agent':'MerchantSettlement-Preprod/1'}
    if body:headers['Content-Type']='application/cbor'
    with closing(http.client.HTTPSConnection(HOST,timeout=15,context=ssl.create_default_context())) as c:
        c.request(method,path,body,headers)
        r=c.getresponse()
        if r.status not in (200,202):return r.status,b''
        data=r.read(LIMIT+1)
        if len(data)>LIMIT:raise ValueError()
        return r.status,data

class Server(ThreadingHTTPServer):
    def __init__(self,*args):
        self.slots=threading.BoundedSemaphore(12)
        super().__init__(*args)
    def process_request(self,sock,addr):
        if not self.slots.acquire(False):return self.shutdown_request(sock)
        sock.settimeout(10)
        try:super().process_request(sock,addr)
        except Exception:self.slots.release();raise
    def process_request_thread(self,*args):
        try:super().process_request_thread(*args)
        finally:self.slots.release()
    def handle_error(self,*args):pass

class Handler(BaseHTTPRequestHandler):
    server_version='Merchant'
    sys_version=''
    def log_message(self,*args):pass
    def send_error(self,code,*args,**kw):self.reply(code)
    def reply(self,status,payload=b''):
        self.send_response(status)
        o=getattr(self,'headers',{}).get('Origin')
        if origin_ok(o):
            self.send_header('Access-Control-Allow-Origin',o)
            self.send_header('Vary','Origin')
            self.send_header('Access-Control-Allow-Methods','GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers','content-type')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Type','application/json')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Content-Length',str(len(payload)))
        self.end_headers()
        if payload:self.wfile.write(payload)
    def run_request(self):
        h=self.headers
        if len(h.get_all('Origin',[]))!=1 or not origin_ok(h.get('Origin')) or any(k in h for k in ['Authorization','Proxy-Authorization','Cookie','project_id','Transfer-Encoding','Expect']):return self.reply(403)
        method=self.command
        pre=method=='OPTIONS'
        if pre:method=h.get('Access-Control-Request-Method')
        if not route(method,self.path):return self.reply(403)
        if pre:
            if h.get('Access-Control-Request-Headers','').strip().lower() not in ('','content-type'):return self.reply(403)
            return self.reply(204)
        tx=body=None
        if method=='POST':
            if len(h.get_all('Content-Type',[]))!=1 or h.get_content_type()!='application/cbor':return self.reply(415)
            if len(h.get_all('Content-Length',[]))!=1 or not re.fullmatch('[0-9]{1,6}',h['Content-Length']):return self.reply(400)
            n=int(h['Content-Length'])
            if n>512:return self.reply(413)
            body=self.rfile.read(n)
            if len(body)!=n:return self.reply(400)
            try:tx=grant(body)
            except ValueError:return self.reply(400)
        elif h.get('Content-Length','0')!='0':return self.reply(400)
        try:
            if not self.server.budget.allow(1,tx):return self.reply(429)
            status,raw=upstream(self.server.key,method,self.path,body)
            if status not in (200,202):return self.reply(status if status in (404,429,503) else 502)
            obj=json.loads(raw)
            data=json.dumps(obj,separators=(',',':'),ensure_ascii=False,allow_nan=False).encode()
            if self.server.key.encode() in data:raise ValueError()
            if tx and obj!=tx:raise ValueError()
            if self.path.endswith('/genesis') and obj.get('network_magic')!=1:raise ValueError()
            if '/utxos' in self.path and not isinstance(obj,list):raise ValueError()
            if '/txs/' in self.path and obj.get('hash')!=self.path.rsplit('/',1)[1]:raise ValueError()
        except Exception:return self.reply(502)
        self.reply(status,data)
    do_GET=do_POST=do_OPTIONS=run_request

if __name__=='__main__':
    key=os.environ.pop('DEMETER_API_KEY','').strip()
    if not re.fullmatch('[A-Za-z0-9_-]{12,256}',key):raise SystemExit('Missing or invalid Demeter port key')
    status,raw=upstream(key,'GET','/api/v0/genesis',None)
    if status!=200 or json.loads(raw).get('network_magic')!=1:raise SystemExit('Expected Preprod')
    s=Server(('0.0.0.0',8080),Handler)
    s.key=key
    s.budget=Budget('/data/budget.sqlite')
    s.serve_forever()
