type Level='info'|'warning'|'error';
const messages:string[]=[];
function redact(value:string):string{
 const secret=(document.getElementById('provider-key') as HTMLInputElement|null)?.value.trim();
 let s=value;if(secret)s=s.split(secret).join('[REDACTED]');
 return s.replace(/https:\/\/[^\s/"']+\.cardano-preprod\.blockfrost-m1\.dmtr\.host/gi,'[DEMETER_ENDPOINT]').replace(/\bpreprod[a-zA-Z0-9]{20,}\b/g,'[PROVIDER_KEY]').slice(0,1000);
}
export function safeError(error:unknown):string{
 const e=error as {message?:unknown;info?:unknown;status?:unknown;response?:{status?:unknown;data?:{message?:unknown;error?:unknown}};data?:{message?:unknown;error?:unknown}}|null;
 const status=e?.response?.status??e?.status;const detail=e?.response?.data?.message??e?.data?.message??e?.response?.data?.error??e?.data?.error;
 // Never stringify arbitrary headers, request configurations, witnesses or wallet objects.
 let message=typeof detail==='string'?detail:typeof e?.message==='string'?e.message:typeof e?.info==='string'?e.info:typeof error==='string'?error:'Wallet or provider error';
 if(/\b(headers|request|config|witnesses)\b\s*["']?\s*:/i.test(message)){try{const raw=JSON.parse(message.slice(message.indexOf('{')));message=typeof raw?.data?.message==='string'?raw.data.message:'Structured provider error (raw data omitted)';}catch{message='Structured provider error (raw data omitted)';}}
 message=message.replace(/[a-fA-F0-9]{128,}/g,'[LONG_HEX_OMITTED]');
 return redact(`${typeof status==='number'?`HTTP ${status}: `:''}${message}`);
}
export function note(level:Level,message:string){messages.push(`${new Date().toISOString()} [${level}] ${redact(message)}`);if(messages.length>80)messages.shift();const box=document.getElementById('diagnostic-log') as HTMLTextAreaElement|null;if(box){box.value=messages.join('\n');box.scrollTop=box.scrollHeight;}}
export function clearNotes(){messages.length=0;const box=document.getElementById('diagnostic-log') as HTMLTextAreaElement;box.value='';}
export async function copyNotes(){const box=document.getElementById('diagnostic-log') as HTMLTextAreaElement;try{await navigator.clipboard.writeText(box.value);return true;}catch{box.focus();box.select();return false;}}
