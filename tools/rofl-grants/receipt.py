"""Read a public transaction only. Never submit or sign."""
import json,re,shutil,subprocess as sp
from gateway import grant

def query(path,tx):
    for tool in ['curl','curl.exe']:
        if not shutil.which(tool):continue
        r=sp.run([tool,'-q','-fsS','--max-time','25','-H','Content-Type: application/json','--data-binary',json.dumps({'_tx_hashes':[tx]}),'https://preprod.koios.rest/api/v1/'+path],stdout=sp.PIPE)
        if r.returncode in (6,7,28):continue
        r.check_returncode()
        rows=json.loads(r.stdout)
        if len(rows)!=1:raise ValueError('Not indexed yet')
        return rows[0]
    raise ConnectionError()

def validate(tx,dest,info,cbor):
    raw=bytes.fromhex(cbor['cbor'])
    if not (grant(raw)==tx==info['tx_hash']==cbor['tx_hash'] and info['block_hash']==cbor['block_hash'] and info['block_height']==cbor['block_height']>0 and str(info['fee'])=='300000'):raise ValueError()
    rows=sorted(info['outputs'],key=lambda row:row['tx_index'])
    if len(rows)!=2:raise ValueError()
    for i,n in enumerate([95000000,5000000]):
        row=rows[i]
        if not (row['tx_index']==i and row['tx_hash']==tx and str(row['value'])==str(n) and row['asset_list']==[] and row['payment_addr']['bech32']==dest and '581d60'+row['payment_addr']['cred']+'1a' in raw.hex()):raise ValueError()
    return info['block_height']

def verify(tx,dest):
    if not re.fullmatch('[0-9a-f]{64}',tx) or not re.fullmatch('addr_test1v[0-9a-z]{40,90}',dest):raise ValueError('Public hash and address required')
    print('PASS indexed on Preprod, sponsor signature, matching hash and 95 + 5 outputs, block',validate(tx,dest,query('tx_info',tx),query('tx_cbor',tx)))
