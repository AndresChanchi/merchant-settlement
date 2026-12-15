use super::*;
fn specimen() -> Vec<u8> {
    hex::decode(include_str!("receipt.hex").trim()).unwrap()
}
#[test]
fn only_signed_sapphire_grant() {
    let mut raw = specimen();
    let digest = validate(&raw).unwrap();
    assert_eq!(
        digest,
        "2649f43f3d24882cdfb41ddbd26a4f0aa71ec260356f16b7edb00b15e4e1e378"
    );
    for i in 0..raw.len() {
        raw[i] ^= 1;
        assert!(validate(&raw).is_err());
        raw[i] ^= 1;
    }
    assert!(validate(&raw[..64]).is_err());
    raw.push(0);
    assert!(validate(&raw).is_err());
}
#[test]
fn fixed_routes_only() {
    assert!(address(BANK));
    for bad in [
        "addr1",
        "https://bad.example",
        "addr_test1v",
        &BANK.replace('v', "/"),
        &BANK.replace('v', "q"),
    ] {
        assert!(!address(bad));
    }
}
#[test]
fn quota_and_replay_survive_window() {
    let mut b = Budget::default();
    for _ in 0..8 {
        assert!(b.take(1, None).is_ok());
    }
    assert!(b.take(1, None).is_err());
    assert!(b.take(12, Some("one")).is_ok());
    assert!(b.take(32, Some("one")).is_err());
    b.calls = MAX_CALLS;
    assert!(b.take(90000, None).is_err());
}
#[test]
fn adjacent_windows_do_not_double_quota() {
    let mut b = Budget::default();
    for _ in 0..8 {
        b.take(10, None).unwrap();
    }
    assert!(b.take(11, None).is_err());
    assert!(b.take(21, None).is_ok());
}
#[test]
fn two_matching_reads_are_required() {
    let a = br#"[{"b":1},{"a":2}]"#;
    let b = br#"[{"a":2}, {"b":1}]"#;
    let c = b"[]";
    assert!(agree(vec![a, b, c]).is_ok());
    assert!(agree(vec![a, c]).is_err());
    assert!(agree(vec![c]).is_err());
    assert!(agree(vec![b"{}", b"{}"]).is_err());
    assert!(agree(vec![b"bad", b"bad"]).is_err());
}
