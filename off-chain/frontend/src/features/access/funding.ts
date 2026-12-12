import {encode,random} from './identity.mjs';
import {element as el} from '../../app/view';
export function bindFunding(){
 const modal=el('funding') as HTMLDialogElement;
 el('top-up').onclick=()=>{
  (el('account-box') as HTMLDialogElement).close();
  el('claim-form').hidden=el('gift-form').hidden=true;
  modal.showModal();
 };
 el('faucet').onclick=()=>{void navigator.clipboard?.writeText(el('access-address').textContent||'').catch(()=>{})};
 el('by-code').onclick=()=>{
  el('gift-form').hidden=true;
  el('claim-form').hidden=false;
  el('voucher-code').focus();
 };
 el('by-gift').onclick=()=>{
  el('claim-form').hidden=true;
  el('gift-form').hidden=false;
 };
 el('generate-code').onclick=()=>{
  const code=el('new-code') as HTMLInputElement;
  code.value=encode(random(32));
  code.hidden=false;
  code.select();
  (el('give-voucher') as HTMLButtonElement).disabled=false;
 };
 for(const id of ['redeem-voucher','give-voucher'])el(id).addEventListener('click',()=>modal.close(),true);
}
