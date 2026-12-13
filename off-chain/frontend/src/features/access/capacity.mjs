export const room=(available,used)=>Math.max(0,40-available-used);
export function tickets(raw,limit,size=13){
 const n=Number(raw);
 if(!/^[1-9][0-9]{0,3}$/.test(raw)||n%size||n>limit*size)throw Error(size+' tADA × 1…'+limit);
 return n/size;
}
