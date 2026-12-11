use cardano/transaction.{OutputReference}
use merchant/account

test marker_cross_language_vector() {
  let seed = OutputReference {
    transaction_id: #"abababababababababababababababababababababababababababababababab",
    output_index: 0,
  }
  and {
    account.marker_name(seed) == #"25d43aad349bd095ecfccad664d3796580d0a4d7368a16755942107b739dac9c",
    account.marker_name(OutputReference { ..seed, output_index: 24 }) == #"3ddd07517205dd8a745887c33a09da0e4a5d63dca1f151ceeedaeeda0551c52b",
  }
}
