export const split=[2500000n,2500000n];
export function permitted(approved,actual){
 return !!approved&&!!actual&&actual.gross>0n&&actual.gross<=40000n&&
 ['merchant','address','marker','gross'].every(k=>actual[k]&&approved[k]===actual[k]);
}
