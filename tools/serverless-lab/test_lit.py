import unittest,lit
class Test(unittest.TestCase):
 def test_render(self):
  a=lit.render('0x'+'a'*40,'C'*80+'"')
  self.assertIn('C'*80+'\\"',a)
  self.assertNotIn('vault="__PKP__"',a)
 def test_reject(self):
  for value in ['MS1'+'A'*80,{},'short','A'*80+'\n']:
   with self.assertRaises(ValueError):lit.render('0x'+'b'*40,value)
