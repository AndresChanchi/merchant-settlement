import unittest,threading,tempfile,sys,contextlib,io
from pathlib import Path
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor
import rofl_ops as op, gateway as g, receipt
from test_gateway import RAW
class Operations(unittest.TestCase):
 def test_race(self):
  with tempfile.TemporaryDirectory() as t:
   b=g.Budget(Path(t)/'db')
   with ThreadPoolExecutor(6) as pool:
    self.assertEqual(sum(pool.map(lambda _:b.allow(1,'same',100),range(6))),1)
 def test_pin(self):
  with tempfile.TemporaryDirectory() as t,patch.object(op,'LAB',Path(t)):
   f=Path(t)/'rofl.yaml';(Path(t)/'app.id').write_text('rofl1example')
   f.write_text('deployments:\n  testnet:\n    network: testnet\n    paratime: sapphire\n    app_id: rofl1example\n')
   self.assertEqual(op.pinned(),'rofl1example')
   f.write_text(f.read_text().replace('network: testnet','network: mainnet'))
   self.assertRaises(SystemExit,op.pinned)
 def test_policy(self):
  with patch.object(op,'pinned',return_value='rofl1example'),patch.object(op,'identity',return_value={'local'}),patch.object(op,'oasis',return_value=b'{"app":{"id":"rofl1example","policy":{"enclaves":["wrong"]}}}'):
   self.assertRaises(SystemExit,op.active)
 def test_receipt(self):
  tx=g.grant(RAW)
  d='addr_test1vr4r0vraftp7h5dmf3ak59gt5vu5eqe8vykmk2syu96fu3q6ljzva'
  c={'tx_hash':tx,'block_height':5524308,'block_hash':'b'*64,'cbor':RAW.hex()}
  i=dict(c,fee=300000,outputs=[dict(tx_index=j,tx_hash=tx,value=v,asset_list=[],payment_addr={'bech32':d,'cred':'ea37b07d4ac3ebd1bb4c7b6a150ba3394c8327612dbb2a04e1749e44'}) for j,v in enumerate([95000000,5000000])])
  self.assertEqual(receipt.validate(tx,d,i,c),5524308)
  self.assertRaises(ValueError,receipt.validate,tx,d+'a',i,c)
  self.assertRaises(ValueError,receipt.validate,tx,d,i,dict(c,block_hash='x'))
  i['outputs'][1]['value']=4999999
  self.assertRaises(ValueError,receipt.validate,tx,d,i,c)
