import {it,expect} from 'vitest';
import {requestId,readRequest} from './request.js';
const sample={policy:'ab'.repeat(28),address:'addr_test1'+'a'.repeat(53),merchant:'12'.repeat(32),payment:'34'.repeat(32)};
it('moves only public identifiers across devices',()=>{
 const hash=requestId({...sample,...{key:'forbidden',amount:'1'}});
 expect(readRequest(hash)).toEqual(sample);
 expect(hash).not.toContain('forbidden');
});
it('rejects mixed domains, partial markers and trailing fields',()=>{
 const h=requestId(sample);
 for(const bad of [h+'?key=x',h+'\n',h.slice(0,-1),h.replace('preprod','preview'),h.toUpperCase(),h.replace('addr_test','addr')])expect(()=>readRequest(bad)).toThrow();
});
