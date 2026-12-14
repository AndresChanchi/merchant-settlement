import hashlib,json,unittest,threading,tempfile,http.client
from pathlib import Path
import gateway as g
from unittest.mock import patch
RAW=bytes.fromhex('84a30081825820ad8fe990f300408d53d0e12d8b33e36d7636f2d07a7377c064bd96cd37a733b100018282581d60ea37b07d4ac3ebd1bb4c7b6a150ba3394c8327612dbb2a04e1749e441a05a995c082581d60ea37b07d4ac3ebd1bb4c7b6a150ba3394c8327612dbb2a04e1749e441a004c4b40021a000493e0a10081825820491bd3d53f8e08b7a9ab2e1f889e7c7ccf5eab5064f63ccebaf92ee2520c93aa58407b40fc4b9417d004b0433b17f394f885f6eac9cc0544fcb6d343b2e858872007ef43ddc31669de08cc990ee87692c172400099c3cb1ab819e83537aa00e7cf04f5f6')
ORIGIN='http://localhost:5173'
class Policy(unittest.TestCase):
 def test_known_cardano_receipt(self):
  self.assertEqual(g.grant(RAW),'2649f43f3d24882cdfb41ddbd26a4f0aa71ec260356f16b7edb00b15e4e1e378')
 def test_each_byte(self):
  for i in range(len(RAW)):
   mutated=bytearray(RAW);mutated[i]^=1
   with self.assertRaises(ValueError):g.grant(bytes(mutated))
  for b in [RAW[:-1],RAW+b'x',b'',RAW.hex().encode()]:
   with self.assertRaises(ValueError):g.grant(b)
 def test_routes(self):
  for p in ['genesis','blocks/latest','txs/'+'a'*64,'addresses/'+g.BANK+'/utxos?page=1','addresses/'+g.BANK+'/utxos/'+'b'*56+'?page=2']:
   self.assertTrue(g.route('GET','/api/v0/'+p))
  for p in ['genesis?x','../genesis','%2egenesis','https://elsewhere','genesis/','tx/submit','addresses/addr1abc/utxos','addresses/'+g.BANK+'/utxos?page=999','utils/txs/evaluate','scripts','accounts']:
   self.assertFalse(g.route('GET','/api/v0/'+p))
  self.assertFalse(g.route('POST','/api/v0/genesis'))
 def test_budget(self):
  with tempfile.TemporaryDirectory() as t:
   b=g.Budget(Path(t)/'q')
   self.assertTrue(b.allow(1,'a',100))
   self.assertFalse(b.allow(1,'a',100))
   self.assertFalse(g.Budget(Path(t)/'q').allow(1,'a',500))
   self.assertFalse(b.allow(121,None,101))
   self.assertTrue(b.allow(120,None,180))
   self.assertFalse(b.allow(1,None,181))
   self.assertTrue(b.allow(1,None,240))
   self.assertTrue(b.allow(1,None,86401))
 def test_quota(self):
  with tempfile.TemporaryDirectory() as t:
   b=g.Budget(Path(t)/'q')
   for i in range(100):self.assertTrue(b.allow(100,None,i*60))
   self.assertFalse(b.allow(1,None,6100))
 def test_origins(self):
  for o in ['null','https://gateway.irys.xyz','https://foo.devnet-1.datasprite-cdn.com','http://localhost:5173.evil','*']:
   self.assertFalse(g.origin_ok(o))
  self.assertTrue(g.origin_ok(ORIGIN))
class Wire(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
  self.s=g.Server(('127.0.0.1',0),g.Handler)
  self.s.budget=g.Budget(Path(self.tmp.name)/'q');self.s.key='synthetic-canary-only'
  threading.Thread(target=self.s.serve_forever,kwargs={'poll_interval':.02},daemon=True).start()
  self.addCleanup(self.s.server_close);self.addCleanup(self.s.shutdown)
 def call(self,method='GET',path='genesis',body=None,origin=ORIGIN,**headers):
  c=http.client.HTTPConnection(*self.s.server_address,timeout=4)
  c.request(method,'/api/v0/'+path,body,{'Origin':origin,**headers})
  r=c.getresponse();v=r.read();c.close()
  self.assertNotIn(self.s.key.encode(),v)
  return r.status,r.headers,v
 @patch('gateway.upstream')
 def test_access(self,up):
  self.assertEqual(self.call(origin='https://evil.invalid')[0],403)
  self.assertEqual(self.call(Authorization='Bearer mock')[0],403)
  self.assertEqual(self.call('POST','tx/submit',RAW)[0],415)
  self.assertEqual(self.call('POST','tx/submit',RAW[:-1],**{'Content-Type':'application/cbor'})[0],400)
  self.assertEqual(self.call('POST','tx/submit',bytes(17000),**{'Content-Type':'application/cbor'})[0],413)
  self.assertEqual(self.call('OPTIONS','tx/submit',**{'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type'})[0],204)
  up.assert_not_called()
 @patch('gateway.upstream')
 def test_read(self,up):
  up.return_value=(200,b'{"network_magic":1}')
  status,headers,_=self.call()
  self.assertEqual(status,200);self.assertEqual(headers['Access-Control-Allow-Origin'],ORIGIN)
  for data in [b'{"network_magic":2}',b'{"error":"synthetic-canary-only"}',b'invalid']:
   up.return_value=(200,data);self.assertEqual(self.call()[0],502)
  for code in [302,401,429,503]:
   up.return_value=(code,b'synthetic-canary-only')
   self.assertIn(self.call()[0],[429,502,503])
 @patch('gateway.upstream')
 def test_ambiguous_submit(self,up):
  up.side_effect=TimeoutError()
  for expected in [502,429]:
   self.assertEqual(self.call('POST','tx/submit',RAW,**{'Content-Type':'application/cbor'})[0],expected)
  self.assertEqual(up.call_count,1)
 @patch('gateway.upstream')
 def test_hash(self,up):
  up.return_value=(200,json.dumps('f'*64).encode())
  self.assertEqual(self.call('POST','tx/submit',RAW,**{'Content-Type':'application/cbor'})[0],502)
if __name__=='__main__':unittest.main()
