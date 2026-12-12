export function allowed(method:string,path:string) {
  return method==='GET' ? /^\/api\/koios\/(tip|genesis|epoch_params\?_epoch_no=\d+)$/.test(path)
    : method==='POST' && /^\/api\/koios\/(address_info|tx_info|tx_cbor|ogmios|submittx|block_info)$/.test(path);
}
