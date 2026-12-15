import {Actor,HttpAgent} from '@icp-sdk/core/agent';
import {actorFor,icTransport} from '../../frontend/src/features/access/grant-ic.mjs';
globalThis.merchantReach = async id => {
 const agent=await HttpAgent.create({host:'https://icp-api.io',retryTimes:0});
 const ledger=Actor.createActor(({IDL})=>IDL.Service({
  icrc1_symbol:IDL.Func([],[IDL.Text],['query'])
 }),{agent,canisterId:'ryjl3-tyaaa-aaaaa-aaaba-cai'});
 if(await ledger.icrc1_symbol()!=='ICP')throw Error('Ledger query failed');
 if(!id)return {symbol:'ICP'};
 const remaining=await (await actorFor(id)).remaining();
 if(!Number.isInteger(remaining)||remaining<2||remaining>400)throw Error('Check campaign quota');
 const rows=await icTransport(id).inventory('addr_test1vq0v8stat893u0syunvrslf5sle4n4y27ndlklwy7tsshkscnun62');
 return {symbol:'ICP',remainingBefore:remaining,eligible:rows.length};
};
