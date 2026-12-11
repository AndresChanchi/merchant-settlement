pub const max_amount = 9223372036854775807

pub const max_fee_bps = 200

pub const basis_points = 10000

pub type Settlement {
  fee: Int,
  net: Int,
}

/// Validate domain bounds before exact integer arithmetic (INV-001/002/005).
pub fn split(gross: Int, fee_bps: Int) -> Option<Settlement> {
  if gross <= 0 || gross > max_amount || fee_bps < 0 || fee_bps > max_fee_bps {
    None
  } else {
    let fee = gross * fee_bps / basis_points
    Some(Settlement { fee, net: gross - fee })
  }
}
