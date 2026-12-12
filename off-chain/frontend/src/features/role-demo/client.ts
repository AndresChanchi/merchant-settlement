import {practice} from '../access/practice';
import {replay} from './receipt';
import { t, type TranslationKey } from '../../shared/i18n';
import { showView } from '../../app/view';
const get=(id:string)=>document.getElementById(id)!;
type Role='merchant'|'customer'|'relayer';
type Action='issue'|'fund'|'settle'|'withdraw';
type Snapshot={network:'preprod';ready:boolean;role:Role|null;step:number;runs:number;history:{action:string;txId:string;round:number}[];pending:string|null;working:boolean;message:string;fault:string;next:{kind:string;action?:Action;actor?:Role};gross:string;fee:string;phase:string|null};
const steps:Action[]=['issue','fund','settle','withdraw'];
const actionText:Record<Action,TranslationKey>={issue:'roleIssue',fund:'roleFund',settle:'roleSettle',withdraw:'roleWithdraw'};
const roleText:Record<Role,TranslationKey>={merchant:'roleMerchant',customer:'roleCustomerShort',relayer:'roleRelayer'};
const mode=()=> (get('journey-mode') as HTMLSelectElement).value;
const local=import.meta.env.VITE_ROLE_RUNNER==='1'&&['127.0.0.1','localhost','[::1]'].includes(location.hostname);
let selected:Role|undefined,s:Snapshot|undefined,request=false,offline=false,refreshing=false;
const set=(id:string,value:string)=>get(id).textContent=value;
const btn=(id:string,disabled:boolean,visible=true)=>{const b=get(id) as HTMLButtonElement;b.disabled=disabled;b.hidden=!visible;};
function render(){
 const active=!!s?.role&&s.next.kind!=='complete';const role=s?.role??selected;
 for(const b of document.querySelectorAll<HTMLButtonElement>('[data-demo-role]')){b.disabled=request||!!s?.working||!!s?.pending||active&&mode()==='live';}
 get('resume-journey').hidden=!active;
 get('practice-input').hidden=mode()!=='practice';
 set('role-demo-availability',mode()==='practice'?t('otherPlayers'):mode()==='history'?t('roleUnavailable'):!s?.ready||offline?t('noRunner'):active?t('roleResume'):s.runs>=3?t('roleLimit'):t('roleAvailable'));
 set('role-journey-heading',role?t(roleText[role]):t('roleChoose'));
 const n=s?.next;const stage=s?.step??0;get('role-timeline').dataset.stage=String(Math.min(stage,3));get('role-timeline').dataset.working=String(!!s?.working);
 for(const [i,action] of steps.entries()) {const el=get('journey-'+action);el.dataset.state=i<stage?'done':i===stage?'active':'waiting';if(i===stage)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');}
 set('journey-amount',(s?.gross??'10000')+' MS-DEMO');set('journey-net',String(BigInt(s?.gross??'10000')-BigInt(s?.fee??'100')));set('journey-fee',s?.fee??'100');
 const stateKey:TranslationKey=!s||offline?'roleUnavailable':s.fault?'roleStopped':s.pending?'rolePending':s.working?'roleProcessing':n?.kind==='complete'?'roleComplete':n?.kind==='human'&&n.action?actionText[n.action]:n?.kind==='auto'?'roleProcessing':'rolePreparing';
 set('journey-state',t(stateKey));set('journey-help',s?.fault?t('roleErrorHelp'):s?.pending?t('rolePendingHelp'):s?.working||n?.kind==='auto'?t('roleAutoHelp'):n?.kind==='complete'?t('roleCompleteHelp'):n?.kind==='human'&&n.action?t(({issue:'roleIssueHelp',fund:'roleFundHelp',settle:'roleSettleHelp',withdraw:'roleWithdrawHelp'} as const)[n.action]):t('roleDemoDisclaimer'));
 set('journey-continue',n?.action?t(actionText[n.action]):t('roleContinue'));btn('journey-continue',request||!!s?.working||!!s?.pending,n?.kind==='human');btn('journey-reconcile',request||!!s?.working,!!s?.pending);btn('journey-resume',request||!!s?.working,n?.kind==='auto'&&!s?.pending);btn('journey-back',false,n?.kind==='complete');
 const list=get('journey-receipts');list.replaceChildren();for(const entry of (s?.history??[]).filter(x=>x.round===s?.runs&&steps.includes(x.action as Action))){const a=document.createElement('a');a.href=`https://preprod.cardanoscan.io/transaction/${entry.txId}`;a.target='_blank';a.rel='noopener noreferrer';a.textContent=`${t(actionText[entry.action as Action])} · ${entry.txId.slice(0,10)}…`;list.append(a);}
 set('role-operator-status',s?JSON.stringify({ready:s.ready,working:s.working,pending:s.pending,round:s.runs,fault:s.fault,stage:s.next},null,2):t('roleUnavailable'));
 btn('prepare-demo-actors',request||!!s?.working||!!s?.pending||!s||s.ready);btn('reconcile-demo-actors',request||!!s?.working,!!s?.pending);
}
async function refresh(){if(!local||request||refreshing)return;refreshing=true;try{const res=await fetch('/api/role-demo/status',{cache:'no-store'});if(!res.ok)throw Error('Runner unavailable');const candidate=await res.json() as Snapshot;if(candidate.network!=='preprod'||!Array.isArray(candidate.history))throw Error('Invalid runner state');s=candidate;offline=false;}catch{offline=true;s=undefined;}finally{refreshing=false;}render();}
async function command(command:string,role?:Role){if(!local||request)return;request=true;render();try{const res=await fetch('/api/role-demo/command',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({command,role})});if(!res.ok)throw Error('Runner rejected operation');s=await res.json() as Snapshot;offline=false;}catch{set('journey-help',t('roleErrorHelp'));}finally{request=false;await refresh();}}
export function bindRoleDemo(){
 get('journey-mode').onchange=()=>{render();void refresh()};
 for(const b of document.querySelectorAll<HTMLButtonElement>('[data-demo-role]'))b.addEventListener('click',()=>{selected=b.dataset.demoRole as Role;if(mode()==='history'){replay(selected);return;}
 if(mode()==='practice'){
  const amount=Number((get('practice-gross') as HTMLInputElement).value);
  void practice(selected,amount).catch(()=>set('role-demo-availability',t('invalidPractice')));return;
 }
 if(!s?.ready||s.runs>=3||offline){render();void refresh();return;}showView('journey');render();void command('start',selected);});
 get('resume-journey').addEventListener('click',()=>{showView('journey');render();});
 get('journey-continue').addEventListener('click',()=>void command('continue'));
 get('journey-reconcile').addEventListener('click',()=>void command('reconcile'));
 get('journey-resume').addEventListener('click',()=>void command('resume'));
 get('journey-back').addEventListener('click',()=>showView('overview'));
 get('prepare-demo-actors').addEventListener('click',()=>void command('prepare'));get('reconcile-demo-actors').addEventListener('click',()=>void command('reconcile'));
 for(const b of document.querySelectorAll('[data-lang]'))b.addEventListener('click',()=>render());
 render();void refresh();if(local)setInterval(()=>{if(!document.hidden)void refresh();},3500);
}
