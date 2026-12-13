// A missing indexer result is never permission to resend.
export function pollDelay(attempt){
 return [15000,30000,60000,120000,120000][attempt]??null;
}
