import hashlib, unittest
from unittest.mock import patch
import verify_release as v

class Verification(unittest.TestCase):
    def setUp(self):
        self.f={'path':'index.html','bytes':3,'sha256':hashlib.sha256(b'abc').hexdigest()}
        self.id='1'*32
        self.record={'sourceRevision':'a'*40,'files':[self.f]}
        self.j={'schema':'merchant-irys-upload-v1','state':'uploaded','sourceRevision':'a'*40,'publisher':'0x'+'1'*40,'manifestId':self.id,'items':{'index.html':{'id':self.id}}}
    def test_exact(self):
        self.assertEqual(v.exact('https://example.org/',self.f,lambda u,n:(b'abc','text/html',u)),'https://example.org/')
    def test_wrong_bytes_or_mime(self):
        for raw,mime in [(b'abd','text/html'),(b'abc','text/plain'),(b'abcd','text/html')]:
            with self.assertRaises(ValueError):v.exact('https://example.org/',self.f,lambda u,n:(raw,mime,u))
    def test_complete(self):self.assertEqual(v.journal_data(self.record,self.j)[0],self.id)
    def test_wrong_revision(self):
        with self.assertRaises(ValueError):v.journal_data(self.record,dict(self.j,sourceRevision='b'*40))
    def test_partial_no_manifest(self):
        self.assertIsNone(v.journal_data(self.record,dict(self.j,state='uploading',items={},manifestId=None,pending='index.html'))[0])
    def test_ambiguous_manifest(self):
        self.assertEqual(v.journal_data(self.record,dict(self.j,state='uploading',manifestId=None,pending='manifest',pendingId=self.id))[0],self.id)
    def test_wrong_manifest(self):
        with self.assertRaises(ValueError):v.journal_data(self.record,dict(self.j,manifestId='bad'))
if __name__=='__main__':unittest.main()
