use accounting/fees
use aiken/fuzz

test inv_001_exact_conservation() {
  fees.split(100000000, 100) == Some(
    fees.Settlement { fee: 1000000, net: 99000000 },
  )
}

test inv_005_zero_fee() {
  fees.split(100000000, 0) == Some(fees.Settlement { fee: 0, net: 100000000 })
}

test inv_005_round_down() {
  fees.split(9999, 1) == Some(fees.Settlement { fee: 0, net: 9999 })
}

test inv_005_round_down_nonzero() {
  fees.split(19999, 1) == Some(fees.Settlement { fee: 1, net: 19998 })
}

test inv_001_maximum_amount() {
  fees.split(fees.max_amount, 200) == Some(
    fees.Settlement { fee: 184467440737095516, net: 9038904596117680291 },
  )
}

test inv_002_reject_negative_amount() {
  fees.split(-1, 100) == None
}

test inv_002_reject_zero_amount() {
  fees.split(0, 100) == None
}

test inv_002_reject_above_limit() {
  fees.split(fees.max_amount + 1, 100) == None
}

test inv_005_reject_negative_rate() {
  fees.split(10000, -1) == None
}

test inv_005_reject_above_ceiling() {
  fees.split(10000, 201) == None
}

test prop_conservation(
  (gross, rate) via fuzz.both(
    fuzz.int_between(1, fees.max_amount),
    fuzz.int_between(0, fees.max_fee_bps),
  ),
) {
  expect Some(result) = fees.split(gross, rate)
  and {
    result.fee + result.net == gross,
    result.fee >= 0,
    result.net > 0,
    result.net <= gross,
  }
}

test prop_fee_floor(
  (gross, rate) via fuzz.both(
    fuzz.int_between(1, fees.max_amount),
    fuzz.int_between(0, fees.max_fee_bps),
  ),
) {
  expect Some(result) = fees.split(gross, rate)
  and {
    result.fee * fees.basis_points <= gross * rate,
    gross * rate < ( result.fee + 1 ) * fees.basis_points,
  }
}

fn invalid_amounts() -> Fuzzer<Int> {
  fuzz.int_between(0 - fees.max_amount, 0)
}

fn invalid_rates() -> Fuzzer<Int> {
  fuzz.int_between(fees.max_fee_bps + 1, fees.max_amount)
}

test prop_invalid_amount(gross via invalid_amounts()) {
  fees.split(gross, 100) == None
}

test prop_invalid_rate(rate via invalid_rates()) {
  fees.split(100000000, rate) == None
}
