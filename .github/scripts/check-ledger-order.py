from pathlib import Path
workflow = Path('.github/workflows/ci.yml').read_text()
ledger = workflow.split('  ledger:', 1)[1].split('  browser-and-publisher:', 1)[0]
recipes = Path('Justfile').read_text()
if 'CARDANO_INIT_REQUIRE_DEVNET' in ledger:
    raise SystemExit('Devnet gate enabled before Yaci startup')
if 'mise exec -- just test\n' not in ledger or 'test-roles test-integration' not in recipes:
    raise SystemExit('Missing integration step')
if 'CARDANO_INIT_REQUIRE_DEVNET=1 just -f devnet/Justfile test' not in recipes:
    raise SystemExit('Missing mandatory Yaci gate')
if 'INDEXER_URL="$API_URL"' not in Path('devnet/scripts/devnet-test.sh').read_text():
    raise SystemExit('Missing indexer binding')
print('PASS mandatory gate scoped to integration')
