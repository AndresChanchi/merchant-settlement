#!/usr/bin/env python3
"""Verify that selected security regressions are detected by Aiken tests."""

import json
import re
import shutil
import subprocess
import sys
import tempfile

from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SEED = 3182733106

ACCOUNTING = "lib/accounting/fees.ak"
IDENTITY = "lib/identity/jwk_snapshot.ak"

MUTATIONS = [
    (
        "accept_zero_amount",
        ACCOUNTING,
        r"gross <= 0",
        "gross < 0",
        ["inv_002_reject_zero_amount"],
    ),
    (
        "accept_amount_above_limit",
        ACCOUNTING,
        r"gross > max_amount",
        "gross > max_amount + 1",
        ["inv_002_reject_above_limit"],
    ),
    (
        "accept_excessive_fee",
        ACCOUNTING,
        r"fee_bps > max_fee_bps",
        "fee_bps > max_fee_bps + 1",
        ["inv_005_reject_above_ceiling"],
    ),
    (
        "incorrect_fee_denominator",
        ACCOUNTING,
        r"gross \* fee_bps / basis_points",
        "gross * fee_bps / (basis_points + 1)",
        ["inv_001_maximum_amount"],
    ),
    (
        "allow_snapshot_replay",
        IDENTITY,
        r"snapshot\.observed_at <= previous_observation",
        "snapshot.observed_at < previous_observation",
        ["replay_rejected"],
    ),
    (
        "allow_expired_snapshot",
        IDENTITY,
        r"upper >= snapshot\.expires_at",
        "upper > snapshot.expires_at",
        ["expiration_rejected"],
    ),
    (
        "allow_future_observation",
        IDENTITY,
        r"snapshot\.observed_at > lower",
        "snapshot.observed_at > lower + 1",
        ["future_observation_rejected"],
    ),
    (
        "bypass_signature_verification",
        IDENTITY,
        (
            r"crypto\.verify_ecdsa_signature\("
            r"\s*oracle_key,\s*"
            r"crypto\.sha2_256\(payload\),\s*"
            r"signature\s*,?\s*\)"
        ),
        r"\g<0> || True",
        [
            "altered_keys_rejected",
            "unauthorized_signer_rejected",
        ],
    ),
]


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def check(project, iterations, deny=False):
    command = [
        "aiken",
        "check",
        "--seed",
        str(SEED),
        "--max-success",
        str(iterations),
    ]

    if deny:
        command.append("--deny")

    result = subprocess.run(
        command,
        cwd=project,
        capture_output=True,
        text=True,
        timeout=180,
        check=False,
    )

    try:
        report = json.loads(result.stdout)
    except json.JSONDecodeError as error:
        print(result.stderr, file=sys.stderr)
        raise RuntimeError(
            "No structured test results; "
            "compilation or infrastructure failure is not a killed mutant."
        ) from error

    tests = {
        (module["name"], test["title"]): test
        for module in report["modules"]
        for test in module["tests"]
    }

    require(
        len(tests) == report["summary"]["total"] > 0,
        "Missing or inconsistent test results",
    )

    require(
        report["seed"] == SEED,
        "Unexpected property test seed",
    )

    return result.returncode, report, tests


def failed_names(tests):
    return {
        title
        for (_, title), test in tests.items()
        if test["status"] == "fail"
    }


def main():
    with tempfile.TemporaryDirectory(
        prefix="merchant-mutations-"
    ) as directory:

        project = Path(directory) / "on-chain"

        shutil.copytree(
            ROOT / "on-chain",
            project,
            ignore=shutil.ignore_patterns(
                "build", "plutus.json"
            ),
        )

        print("Checking GREEN baseline...", file=sys.stderr)

        status, baseline, tests = check(
            project, 1000, deny=True
        )

        require(
            status == 0 and not failed_names(tests),
            "Baseline must be GREEN",
        )

        properties = [
            test
            for (module, _), test in tests.items()
            if module == "accounting/fees.test"
            and "iterations" in test
        ]

        require(
            len(properties) >= 4
            and all(
                p["iterations"] >= 1000
                for p in properties
            ),
            "Accounting property tests were not fully executed",
        )

        baseline_names = {
            title for (_, title) in tests
        }

        results = []

        # Each mutation is applied independently.
        for name, relative, pattern, replacement, expected in MUTATIONS:
            target = project / relative
            original = target.read_text()

            require(
                set(expected) <= baseline_names,
                f"{name}: required regression tests missing",
            )

            mutated, count = re.subn(
                pattern, replacement, original
            )

            require(
                count == 1,
                f"{name}: mutation target changed ({count} matches)",
            )

            print(f"Testing {name}...", file=sys.stderr)

            try:
                target.write_text(mutated)

                status, report, mutant_tests = check(
                    project, 100
                )

                require(
                    set(mutant_tests) == set(tests),
                    f"{name}: test suite changed",
                )

                failed = failed_names(mutant_tests)

                killed = (
                    status != 0
                    and set(expected) <= failed
                )

                results.append({
                    "mutation": name,
                    "status": "killed" if killed else "survived",
                    "expected_failures": expected,
                    "observed_failures": sorted(failed),
                })

                print(
                    f"  {'KILLED' if killed else 'SURVIVED'}",
                    file=sys.stderr,
                )

            finally:
                target.write_text(original)

        killed_count = sum(
            result["status"] == "killed"
            for result in results
        )

        print(json.dumps({
            "seed": SEED,
            "baseline": baseline["summary"],
            "baseline_property_iterations": 1000,
            "mutation_property_iterations": 100,
            "selected_mutants": len(results),
            "killed": killed_count,
            "survived": len(results) - killed_count,
            "results": results,
        }, indent=2))

        require(
            killed_count == len(results),
            "One or more mutations survived",
        )


if __name__ == "__main__":
    main()
