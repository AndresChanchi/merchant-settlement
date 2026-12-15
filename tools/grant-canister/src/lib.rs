#[cfg(test)]
mod tests;
#[cfg(any(test, not(feature = "pilot")))]
use blake2::{Blake2b, Digest, digest::consts::U32};
use ic_cdk::api;
#[cfg(not(feature = "pilot"))]
use ic_cdk_management_canister::HttpRequest;
use ic_cdk_management_canister::{
    FlexibleHttpRequest, FlexibleHttpRequestResult, HttpMethod, ReplicationCounts,
};
use std::cell::RefCell;

const BANK: &str = "addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62";
#[cfg(any(test, not(feature = "pilot")))]
const KEY: &str = "491bd3d53f8e08b7a9ab2e1f889e7c7ccf5eab5064f63ccebaf92ee2520c93aa";
const MAX_CALLS: u32 = if cfg!(feature = "pilot") { 12 } else { 400 };
const FLOOR: u128 = 200_000_000_000;
const HOST: &str = "https://preprod.koios.rest/api/v1/";
type ResultOf<T> = Result<T, String>;

fn address(s: &str) -> bool {
    if s.len() != 63 || !s.starts_with("addr_test1v") {
        return false;
    }
    bech32::primitives::decode::CheckedHrpstring::new::<bech32::Bech32>(s).is_ok_and(|a| {
        a.hrp().as_str() == "addr_test"
            && a.byte_iter().len() == 29
            && a.byte_iter().next() == Some(0x60)
    })
}

// Rebuild the sole permitted canonical CBOR body and its witness envelope.
// No arbitrary transaction, destination pair, URL or request headers.
#[cfg(any(test, not(feature = "pilot")))]
fn validate(raw: &[u8]) -> ResultOf<String> {
    let err = || String::from("invalid grant");
    if !(228..=230).contains(&raw.len()) {
        return Err(err());
    }
    let n = raw.len() - 228;
    let h = hex::encode(raw);
    let input = &h[14..78];
    let index = &h[78..80 + 2 * n];
    let ix = match index.len() {
        2 => u16::from_str_radix(index, 16).map_err(|_| err())?,
        4 if index.starts_with("18") => u16::from_str_radix(&index[2..], 16).map_err(|_| err())?,
        6 if index.starts_with("19") => u16::from_str_radix(&index[2..], 16).map_err(|_| err())?,
        _ => return Err(err()),
    };
    if n != usize::from(ix >= 24) + usize::from(ix >= 256) || input.bytes().all(|x| x == b'0') {
        return Err(err());
    }
    let off = 92 + 2 * n;
    let dest = &h[off..off + 56];
    if dest.bytes().all(|x| x == b'0') {
        return Err(err());
    }
    let body = format!(
        "a30081825820{input}{index}018282581d60{dest}1a05a995c082581d60{dest}1a004c4b40021a000493e0"
    );
    let sig = &raw[raw.len() - 66..raw.len() - 2];
    if h != format!("84{body}a10081825820{KEY}5840{}f5f6", hex::encode(sig)) {
        return Err(err());
    }
    let digest = Blake2b::<U32>::digest(hex::decode(body).map_err(|_| err())?);
    let key: [u8; 32] = hex::decode(KEY)
        .map_err(|_| err())?
        .try_into()
        .map_err(|_| err())?;
    ed25519_dalek::VerifyingKey::from_bytes(&key)
        .map_err(|_| err())?
        .verify_strict(
            &digest,
            &ed25519_dalek::Signature::from_slice(sig).map_err(|_| err())?,
        )
        .map_err(|_| err())?;
    Ok(hex::encode(digest))
}

#[derive(Default, candid::CandidType, serde::Deserialize)]
struct Budget {
    calls: u32,
    recent: Vec<u64>,
    sent: Vec<String>,
}
impl Budget {
    fn take(&mut self, sec: u64, id: Option<&str>) -> ResultOf<()> {
        if self.calls >= MAX_CALLS {
            return Err("campaign ended".into());
        }
        self.recent.retain(|t| sec.saturating_sub(*t) < 11);
        if self.recent.len() >= 8 {
            return Err("try later".into());
        }
        if let Some(hash) = id {
            if self.sent.len() >= 10 || self.sent.iter().any(|x| x == hash) {
                return Err("check receipt".into());
            }
            self.sent.push(hash.to_string());
        }
        self.calls += 1;
        self.recent.push(sec);
        Ok(())
    }
}
thread_local! {static BUDGET:RefCell<Budget>=RefCell::new(Budget::default());}
#[ic_cdk::pre_upgrade]
fn save() {
    BUDGET.with_borrow(|b| ic_cdk::storage::stable_save((b,)).expect("save"))
}
#[ic_cdk::post_upgrade]
fn restore() {
    let (b,): (Budget,) = ic_cdk::storage::stable_restore().expect("restore");
    BUDGET.set(b)
}
#[ic_cdk::query]
fn remaining() -> u32 {
    BUDGET.with_borrow(|b| MAX_CALLS.saturating_sub(b.calls))
}
#[ic_cdk::inspect_message]
fn inspect() {
    if (api::msg_method_name() == "snapshot"
        || (!cfg!(feature = "pilot") && api::msg_method_name() == "broadcast"))
        && api::msg_arg_data().len() <= 512
        && remaining() > 0
        && api::canister_cycle_balance() > FLOOR
    {
        api::accept_message()
    }
}
fn agree(bodies: Vec<&[u8]>) -> ResultOf<Vec<u8>> {
    let mut seen = Vec::new();
    for body in bodies {
        let Ok(mut rows) = serde_json::from_slice::<Vec<serde_json::Value>>(body) else {
            continue;
        };
        if rows.len() > 1000 || !rows.iter().all(|row| row.is_object()) {
            continue;
        }
        rows.sort_by_cached_key(|r| r.to_string());
        let bytes = serde_json::to_vec(&rows).map_err(|_| "invalid data")?;
        if seen.contains(&bytes) {
            return Ok(bytes);
        }
        seen.push(bytes);
    }
    Err("no matching reads".into())
}
fn charge(cost: u128, id: Option<&str>) -> ResultOf<()> {
    if cost > 2_000_000_000 || api::canister_cycle_balance() < FLOOR + cost {
        return Err("budget unavailable".into());
    }
    BUDGET.with_borrow_mut(|b| b.take(api::time() / 1_000_000_000, id))
}
async fn read(req: FlexibleHttpRequest) -> ResultOf<Vec<u8>> {
    let req = req
        .with_replication(ReplicationCounts {
            min_responses: 2,
            max_responses: 3,
            total_requests: 3,
        })
        .with_header("User-Agent", "MerchantSettlement-Preprod/1");
    charge(req.get_cost(), None)?;
    let FlexibleHttpRequestResult::Ok(replies) =
        req.send().await.map_err(|_| "read unavailable")?
    else {
        return Err("insufficient responses".into());
    };
    agree(
        replies
            .iter()
            .filter(|r| r.status == 200u32)
            .map(|r| r.body.as_slice())
            .collect(),
    )
}
#[cfg(not(feature = "pilot"))]
async fn call(req: HttpRequest, id: &str) -> ResultOf<Vec<u8>> {
    let req = req
        .non_replicated()
        .with_header("User-Agent", "MerchantSettlement-Preprod/1");
    charge(req.get_cost(), Some(id))?;
    let r = req.send().await.map_err(|_| "check receipt")?;
    if r.status != 200u32 && r.status != 202u32 {
        return Err("check receipt".into());
    }
    Ok(r.body)
}
thread_local! {static VERIFIED:std::cell::Cell<u64>=const{std::cell::Cell::new(0)};}
async fn preprod() -> ResultOf<()> {
    let now = api::time();
    if VERIFIED.get() > now {
        return Ok(());
    }
    let bytes =
        read(FlexibleHttpRequest::new(format!("{HOST}genesis")).with_max_response_bytes(16384))
            .await?;
    let rows: Vec<serde_json::Value> =
        serde_json::from_slice(&bytes).map_err(|_| "invalid genesis")?;
    if rows.len() != 1
        || rows[0]["networkid"] != "Testnet"
        || !(rows[0]["networkmagic"] == "1" || rows[0]["networkmagic"] == 1)
    {
        return Err("wrong ledger".into());
    }
    VERIFIED.set(now.saturating_add(300_000_000_000));
    Ok(())
}
#[ic_cdk::update]
async fn snapshot(addr: String) -> ResultOf<Vec<u8>> {
    if cfg!(feature = "pilot") && !addr.is_empty() {
        return Err("inventory only".into());
    }
    let a = if addr.is_empty() { BANK } else { &addr };
    if !address(a) {
        return Err("enterprise address required".into());
    }
    preprod().await?;
    let body = serde_json::json!({"_addresses":[a],"_extended":true}).to_string();
    read(
        FlexibleHttpRequest::new(format!("{HOST}address_utxos"))
            .with_method(HttpMethod::POST)
            .with_header("Content-Type", "application/json")
            .with_body(body.into_bytes())
            .with_max_response_bytes(65536),
    )
    .await
}
#[cfg(not(feature = "pilot"))]
#[ic_cdk::update]
async fn broadcast(raw: Vec<u8>) -> ResultOf<String> {
    let id = validate(&raw)?;
    preprod().await?;
    let reply = call(
        HttpRequest::new(format!("{HOST}submittx"))
            .with_method(HttpMethod::POST)
            .with_header("Content-Type", "application/cbor")
            .with_body(raw)
            .with_max_response_bytes(2048),
        &id,
    )
    .await?;
    let response = std::str::from_utf8(&reply)
        .map_err(|_| "check receipt")?
        .trim();
    if response != id && response != format!("\"{id}\"") {
        return Err("check receipt".into());
    }
    Ok(id)
}
ic_cdk::export_candid!();
