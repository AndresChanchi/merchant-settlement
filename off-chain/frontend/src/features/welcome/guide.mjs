export function destination(input,own){
 const address=input.trim();
 if(!/^addr_test1[a-z0-9]{50,150}$/.test(address)||address===own)throw Error('Invalid recipient');
 return address;
}
