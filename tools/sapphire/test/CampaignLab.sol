// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

import {GrantBody} from "../src/PreprodSponsor.sol";

// Test-only port of the OR-DLEQ experiment to the EVM group.
// Two pre-enrolled public keys, no signer and no production funding.
library CurveLab {
    uint256 internal constant Q = 21888242871839275222246405745257275088548364400416034343698204186575808495617;
    uint256 internal constant P = 21888242871839275222246405745257275088696311157297823662689037894645226208583;

    struct Point {
        uint256 x;
        uint256 y;
    }

    function g() internal pure returns (Point memory) {
        return Point(1, 2);
    }

    function op(address target, bytes memory data) private view returns (Point memory) {
        (bool ok, bytes memory result) = target.staticcall{gas: 40000}(data);
        require(ok && result.length == 64, "curve operation");
        return abi.decode(result, (Point));
    }

    function mul(Point memory a, uint256 k) internal view returns (Point memory) {
        return op(address(7), abi.encode(a, k));
    }

    function sum(Point memory a, Point memory b) internal view returns (Point memory) {
        return op(address(6), abi.encode(a, b));
    }

    function validate(Point memory a) internal view {
        require(a.x < P && a.y < P && (a.x | a.y) != 0, "canonical nonzero point");
        Point memory b = mul(a, 1);
        require(a.x == b.x && a.y == b.y);
    }

    // Public campaign input only. A known scalar times G would expose the member.
    function secondBase(bytes32 scope) internal view returns (Point memory) {
        for (uint256 i = 0; i < 128; i++) {
            uint256 x = uint256(keccak256(abi.encode("MS/BN254/H/v1", scope, i)));
            if (x >= P) continue;
            uint256 rhs = addmod(mulmod(mulmod(x, x, P), x, P), 3, P);
            (bool ok, bytes memory result) =
                address(5).staticcall(abi.encode(uint256(32), uint256(32), uint256(32), rhs, (P + 1) / 4, P));
            require(ok && result.length == 32);
            uint256 y = abi.decode(result, (uint256));
            if (mulmod(y, y, P) == rhs) return Point(x, y);
        }
        revert("no base");
    }
}

contract CampaignLab is GrantBody {
    using CurveLab for CurveLab.Point;

    struct Proof {
        CurveLab.Point tag;
        uint256[2] c;
        uint256[2] z;
    }
    CurveLab.Point[2] private keys;
    CurveLab.Point private h;
    bytes32 public immutable domain;
    mapping(bytes32 => bytes32) public authorizedBody;
    mapping(bytes32 => bool) public reserved;

    constructor(bytes32 campaign, CurveLab.Point[2] memory roster) {
        require(campaign != 0);
        roster[0].validate();
        roster[1].validate();
        require(roster[0].x != roster[1].x, "duplicate or opposite keys");
        keys[0] = roster[0];
        keys[1] = roster[1];
        domain = keccak256(abi.encode("MS/preprod/100/OR/v1", block.chainid, address(this), campaign, roster));
        h = CurveLab.secondBase(domain);
    }

    function base() external view returns (CurveLab.Point memory) {
        return h;
    }

    function reserve(bytes32 txid, uint16 ix, bytes28 recipient, Proof calldata proof) external {
        bytes32 body = digest(txid, ix, recipient);
        bytes32 input = keccak256(abi.encode(txid, ix));
        proof.tag.validate();
        bytes32 nullifier = keccak256(abi.encode(domain, proof.tag));
        require(authorizedBody[nullifier] == 0 && !reserved[input], "already reserved");
        CurveLab.Point[4] memory pairs;
        uint256 total;
        for (uint256 j = 0; j < 2; j++) {
            uint256 c = proof.c[j];
            uint256 z = proof.z[j];
            require(c < CurveLab.Q && z < CurveLab.Q, "scalar");
            total = addmod(total, c, CurveLab.Q);
            pairs[2 * j] = CurveLab.g().mul(z).sum(keys[j].mul(c));
            pairs[2 * j + 1] = h.mul(z).sum(proof.tag.mul(c));
        }
        require(total == uint256(keccak256(abi.encode(domain, body, proof.tag, pairs))) % CurveLab.Q, "proof");
        reserved[input] = true;
        authorizedBody[nullifier] = body;
    }
}
