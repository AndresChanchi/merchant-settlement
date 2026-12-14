import unittest
from publisher import grant_endpoint

class Endpoint(unittest.TestCase):
    def test_default(self):
        self.assertEqual(grant_endpoint(''), '')
        self.assertEqual(grant_endpoint('wss://preprod.example.org:1337'), 'wss://preprod.example.org:1337')

    def test_public_origin_only(self):
        for url in ('wss://user@node.example','wss://node.example/auth','wss://node.example/?key=secret',
                    'http://node.example','wss://node.example#secret','wss://node.example:99999','wss://ogmios.fixture.invalid'):
            with self.assertRaises(ValueError):
                grant_endpoint(url)
