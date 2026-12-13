// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;
import {GrantBody} from "../src/PreprodSponsor.sol";

contract MeshVectors is GrantBody {
    function testMeshHashes() public pure {
        bytes32 txid=hex"abababababababababababababababababababababababababababababababab";
        bytes28 dest=hex"11111111111111111111111111111111111111111111111111111111";
        require(digest(txid,0,dest)==0xe84bd99d667c986b8108c83f0bdccef3447524767142daa7e8b6b51cf9f266b9);
        require(digest(txid,23,dest)==0xc512c7ef5ebf6d9f8d67017d90e44080e971a0f93a124baf54245d2764baac6d);
        require(digest(txid,24,dest)==0x4cc4ba01ee3175aeba4987ea8fc0ee573e16be555c2eb8372ac6df9be88892c9);
        require(digest(txid,255,dest)==0xdb5132e07880a02637ca48b331996569c15ccdfe059ec8f384a7dcbcc2de13bc);
        require(digest(txid,256,dest)==0xf6ee7a1da90993cce4fb0fe8429db0e979110eef5727d230a3cb0a63bf029c65);
        require(digest(txid,65535,dest)==0x8e699bf6dd0b63985528afcb0f6c468d32e79425f805ee73f7a33359b21be64c);
    }
}
