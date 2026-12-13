// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

// RFC 7693 BLAKE2b-256 for exactly one nonempty final block.
// Sapphire does not require an EIP-152 dependency here.
library OneBlock {
    bytes constant SIGMA = hex"000102030405060708090a0b0c0d0e0f0e0a0408090f0d06010c00020b0705030b080c0005020f0d0a0e030607010904070903010d0c0b0e0206050a04000f080900050702040a0f0e010b0c0608030d020c060a000b0803040d07050f0e01090c05010f0e0d040a000706030902080b0d0b070e0c01030905000f040806020a060f0e090b0300080c020d0701040a050a020804070601050f0b090e030c0d00";
    function rot(uint64 x,uint8 n) private pure returns(uint64){
        return (x>>n)|(x<<(64-n));
    }
    function mix(uint64[16] memory v,uint a,uint b,uint c,uint d,uint64 x,uint64 y) private pure {
        unchecked {
            v[a]+=v[b]+x; v[d]=rot(v[d]^v[a],32);
            v[c]+=v[d]; v[b]=rot(v[b]^v[c],24);
            v[a]+=v[b]+y; v[d]=rot(v[d]^v[a],16);
            v[c]+=v[d]; v[b]=rot(v[b]^v[c],63);
        }
    }
    function hash(bytes memory data) internal pure returns(bytes32){
        require(data.length>0 && data.length<=128);
        uint64[8] memory h=[uint64(0x6a09e667f3bcc908),0xbb67ae8584caa73b,0x3c6ef372fe94f82b,0xa54ff53a5f1d36f1,0x510e527fade682d1,0x9b05688c2b3e6c1f,0x1f83d9abfb41bd6b,0x5be0cd19137e2179];
        uint64[16] memory v;
        uint64[16] memory m;
        for(uint i;i<8;i++)v[i+8]=h[i];
        h[0]^=0x01010020;
        for(uint i;i<8;i++)v[i]=h[i];
        v[12]^=uint64(data.length);v[14]=~v[14];
        for(uint i;i<data.length;i++)m[i/8]|=uint64(uint8(data[i]))<<uint8(8*(i%8));
        bytes memory sigma=SIGMA;
        for(uint r;r<12;r++){
            for(uint j;j<8;j++){
                uint k=(r%10)*16+j*2;
                uint a=j%4;uint t=j/4;
                mix(v,a,4+(a+t)%4,8+(a+2*t)%4,12+(a+3*t)%4,m[uint8(sigma[k])],m[uint8(sigma[k+1])]);
            }
        }
        uint out;
        for(uint i;i<4;i++){
            uint64 word=h[i]^v[i]^v[i+8];
            for(uint j;j<8;j++){out=(out<<8)|uint8(word);word>>=8;}
        }
        return bytes32(out);
    }
}

contract GrantBody {
    function digest(bytes32 txid,uint16 ix,bytes28 recipient) public pure returns(bytes32){
        require(recipient!=0 && txid!=0);
        bytes memory n=ix<24?abi.encodePacked(uint8(ix)):ix<256?abi.encodePacked(hex"18",uint8(ix)):abi.encodePacked(hex"19",ix);
        // One key input, 95 + 5 to the same testnet enterprise address, 0.3 fee.
        return OneBlock.hash(abi.encodePacked(hex"a30081825820",txid,n,hex"018282581d60",recipient,hex"1a05a995c082581d60",recipient,hex"1a004c4b40021a000493e0"));
    }
}

// Public Preprod faucet. Never fund this test-only key with other assets.
// No arbitrary signing entry point. No owner or upgrade mechanism.
contract PreprodSponsor is GrantBody {
    bytes private secret;
    bytes32 public publicKey;
    constructor(){
        require(block.chainid==23295);
        (bool ok,bytes memory seed)=address(0x0100000000000000000000000000000000000001).staticcall(abi.encode(uint256(32),bytes("merchant/preprod/100/v1")));
        require(ok && seed.length==32 && bytes32(seed)!=0);
        bytes memory pair;
        (ok,pair)=address(0x0100000000000000000000000000000000000005).staticcall(abi.encode(uint256(1),seed));
        require(ok);
        (bytes memory pk,bytes memory sk)=abi.decode(pair,(bytes,bytes));
        require(pk.length==32 && sk.length!=0);
        publicKey=bytes32(pk);secret=sk;
    }
    function witness(bytes32 txid,uint16 ix,bytes28 recipient) external view returns(bytes32 r,bytes32 s){
        bytes32 msgHash=digest(txid,ix,recipient);
        (bool ok,bytes memory sig)=address(0x0100000000000000000000000000000000000006).staticcall(
            abi.encode(uint256(1),secret,bytes(""),abi.encodePacked(msgHash)));
        require(ok && sig.length==64);
        return abi.decode(sig,(bytes32,bytes32));
    }
}
