import unittest
from status import BANK, inventory

class Stock(unittest.TestCase):
    row=dict(address=BANK,tx_hash='ab'*32,tx_index=0,value='100300000',asset_list=[],
             datum_hash=None,inline_datum=None,reference_script=None)
    def test_count(self):
        self.assertEqual(inventory([]),0)
        self.assertEqual(inventory([self.row]),1)
        for change in (dict(value='100000000'),dict(value='200600000'),dict(asset_list=[1]),
                       dict(inline_datum={'bytes':'01'}),dict(datum_hash='ab'),dict(reference_script='01'),dict(tx_index=65536)):
            self.assertEqual(inventory([{**self.row,**change}]),0)
    def test_incomplete(self):
        for rows in (None,[self.row,self.row],[dict(self.row,address='other')]):
            with self.assertRaises(SystemExit):
                inventory(rows)
