"""Read-only check for the published Preprod sponsor. No operator wallet."""
import json
from pathlib import Path
import subprocess as sp
import tempfile
import shutil
from deploy import here, rpc, verify, check

TX = '0xeb58fb822c31a9827d49a4018382571c409f258a4f097b4b2bd998e028b438e4'
CONTRACT = '0x3C89C9790c8777266510A847e055Ab6c2Ae71Aaa'
PUBLIC = '491bd3d53f8e08b7a9ab2e1f889e7c7ccf5eab5064f63ccebaf92ee2520c93aa'
BANK = 'addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62'

def inventory(rows):
    check(isinstance(rows, list), 'Koios unavailable')
    seen = set()
    count = 0
    for row in rows:
        check(row['address'] == BANK and isinstance(row['asset_list'], list), 'Incomplete output')
        key = (row['tx_hash'], row['tx_index'])
        check(key not in seen and len(bytes.fromhex(key[0])) == 32 and type(key[1]) is int and key[1]>=0, 'Invalid output')
        seen.add(key)
        if key[1] <= 65535 and row['value']=='100300000' and not any(
            row[k] for k in ('asset_list','datum_hash','inline_datum','reference_script')
        ):
            count += 1
    return count

def koios(data):
    # Only retry a read after a DNS failure. Windows resolves its own HTTPS host.
    args=['-q','-fsS','--max-time','35','-H','Content-Type: application/json',
          '--data-binary','@-','https://preprod.koios.rest/api/v1/address_utxos']
    result=sp.run(['curl',*args],input=data.encode(),capture_output=True)
    if result.returncode==6 and shutil.which('curl.exe'):
        print('Koios DNS failed in Linux. Trying Windows curl over HTTPS.')
        result=sp.run(['curl.exe',*args],input=data.encode(),capture_output=True)
    check(result.returncode==0,'Koios unavailable (curl %d). Inventory unknown. Check DNS or retry later.' % result.returncode)
    try:
        return json.loads(result.stdout)
    except ValueError:
        raise SystemExit('Invalid Koios response. Inventory unknown.')

def main():
    check(rpc('eth_chainId')=='0x5aff','Wrong network')
    tx=rpc('eth_getTransactionReceipt',TX)
    check(tx and tx['status']=='0x1' and tx['transactionHash'].lower()==TX and
          tx['contractAddress'].lower()==CONTRACT.lower(),'Wrong deployment')
    sp.run(['forge','test','--root',str(here)],cwd=here,check=True)
    obj=json.loads((here/'out/PreprodSponsor.sol/PreprodSponsor.json').read_text())
    with tempfile.TemporaryDirectory() as tmp:
        verify(CONTRACT,obj,Path(tmp),report=False)
        check(json.loads((Path(tmp)/'public.json').read_text())==dict(contract=CONTRACT,pub=PUBLIC),'Key mismatch')
    print('PASS Sapphire runtime, key and witness ·', CONTRACT, flush=True)
    data=json.dumps({'_addresses':[BANK],'_extended':True})
    rows=koios(data)
    n=inventory(rows)
    print('Preprod ·',BANK)
    print('Indexed outputs:',len(rows),'· eligible 100 tADA grants:',n)
    if not n:
        print('Wait if a contribution is pending. Otherwise fund one 100.3 tADA output via Sapphire in the support panel. V2 is separate.')

if __name__=='__main__':
    main()
