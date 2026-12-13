export async function observe(read,sleep,limit=36){
 for(let i=0;i<limit;i++){
  await sleep(4000);
  try{if(await read())return true}catch{/* indexer temporarily unavailable */}
 }
 return false;
}
