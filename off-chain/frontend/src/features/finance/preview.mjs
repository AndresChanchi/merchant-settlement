export function preview(input){
 if(!Number.isInteger(input)||input<1||input>5)throw Error('Range');
 return {out:Math.floor(3000*input*997/(10000+997*input))};
}
