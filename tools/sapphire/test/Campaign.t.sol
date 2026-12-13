// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;
import {CurveLab as C, CampaignLab} from "./CampaignLab.sol";

contract CampaignTest {
    using C for C.Point;
    CampaignLab gate;
    C.Point[2] keys;
    bytes32 constant TX = bytes32(uint256(123));
    bytes28 constant DEST = bytes28(uint224(45));

    function setUp() public {
        keys[0] = C.g().mul(17);
        keys[1] = C.g().mul(41);
        gate = new CampaignLab(bytes32(uint256(1)), keys);
    }

    // Deterministic synthetic scalars for test vectors only. Never submit a secret.
    function vector(uint256 j, uint256 nonce, uint16 ix) internal view returns (CampaignLab.Proof memory p) {
        uint256 s = j == 0 ? 17 : 41;
        C.Point memory h = gate.base();
        p.tag = h.mul(s);
        uint256 other = 1 - j;
        p.c[other] = 19;
        p.z[other] = 53;
        C.Point[4] memory a;
        a[2 * j] = C.g().mul(nonce);
        a[2 * j + 1] = h.mul(nonce);
        a[2 * other] = C.g().mul(53).sum(keys[other].mul(19));
        a[2 * other + 1] = h.mul(53).sum(p.tag.mul(19));
        bytes32 challenge = keccak256(abi.encode(gate.domain(), gate.digest(TX, ix, DEST), p.tag, a));
        p.c[j] = addmod(uint256(challenge), C.Q - 19, C.Q);
        p.z[j] = addmod(nonce, C.Q - mulmod(s, p.c[j], C.Q), C.Q);
    }

    function reject(CampaignLab target, uint16 ix, bytes28 dest, CampaignLab.Proof memory p) internal {
        (bool ok,) = address(target).call(abi.encodeCall(target.reserve, (TX, ix, dest, p)));
        require(!ok, "accepted invalid reservation");
    }

    function testNewNonceAndNewInputCannotResetQuota() public {
        CampaignLab.Proof memory p = vector(0, 73, 0);
        gate.reserve(TX, 0, DEST, p);
        require(gate.authorizedBody(keccak256(abi.encode(gate.domain(), p.tag))) == gate.digest(TX, 0, DEST));
        reject(gate, 0, DEST, p);
        reject(gate, 1, DEST, vector(0, 79, 1));
        reject(gate, 0, DEST, vector(1, 83, 0));
        gate.reserve(TX, 1, DEST, vector(1, 89, 1));
    }

    function testBindsDestinationInputAndCampaign() public {
        CampaignLab.Proof memory p = vector(1, 97, 0);
        reject(gate, 0, bytes28(uint224(44)), p);
        reject(gate, 1, DEST, p);
        reject(new CampaignLab(bytes32(uint256(2)), keys), 0, DEST, p);
        gate.reserve(TX, 0, DEST, p);
    }

    function testMalformedProofDoesNotBurnGrant() public {
        CampaignLab.Proof memory p = vector(0, 103, 0);
        p.z[1]++;
        reject(gate, 0, DEST, p);
        p.c[0] = C.Q;
        reject(gate, 0, DEST, p);
        p = vector(0, 107, 0);
        p.tag = C.Point(0, 0);
        reject(gate, 0, DEST, p);
        gate.reserve(TX, 0, DEST, vector(0, 109, 0));
    }
}
