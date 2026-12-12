import {social} from './access';
import {encode,random} from './identity.mjs';
import {element,showView,status} from '../../app/view';
import {t} from '../../shared/i18n';

export function bindFunding(){
 const chooser=element('recipient') as HTMLSelectElement;
 const discover=()=>{
  const wallets=(window as any).cardano??{};
  const previous=chooser.value;
  chooser.length=1;
  for(const [name,w] of Object.entries<any>(wallets)){
   if(typeof w?.enable==='function'&&name!=='google')chooser.add(new Option(w.name||name,name));
  }
  if(Array.from(chooser.options).some(o=>o.value===previous))chooser.value=previous;
 };
 discover();
 element('refresh-wallets').onclick=discover;
 element('generate-code').onclick=()=>{
  const code=element('new-code') as HTMLInputElement;
  code.value=encode(random(32));
  code.hidden=false;
  code.select();
  (element('give-voucher') as HTMLButtonElement).disabled=false;
 };
 element('open-workspace').onclick=async()=>{
  if(chooser.value==='google'&&!social()){status(t('goGoogle'));return}
  showView('setup');
  const engine=await import('../settlement/controller');
  await engine.dispatch(chooser.value==='google'?'social':'connect');
 };
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const panel=element('funding');
 panel.onpointermove=event=>{
  const rect=panel.getBoundingClientRect();
  panel.style.setProperty('--x',event.clientX-rect.left+'px');
  panel.style.setProperty('--y',event.clientY-rect.top+'px');
 };
 const observer=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){
   e.target.animate([{opacity:.3,transform:'translateY(16px)'},{opacity:1,transform:'translateY(0)'}],{duration:420,easing:'ease-out'});
   observer.unobserve(e.target);
  }
 });
 observer.observe(panel);
}
