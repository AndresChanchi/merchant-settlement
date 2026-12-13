import {phrase as t} from '../../shared/i18n/phrases';
export function renderRule(ref?:string,total?:bigint){
 const el=document.getElementById('rule-panel')!;
 const id=(ref??'')+'-'+document.documentElement.lang;
 if(el.dataset.key===id)return;
 el.replaceChildren();el.dataset.key=id;
 if(!ref||!total)return;
 const box=document.createElement('label'),check=document.createElement('input');
 check.type='checkbox';check.id='rule-use';
 box.append(check,t('Repartir al retirar esta factura','Split this invoice on withdrawal','Dividir ao retirar esta fatura','Разделить выручку при выводе'));
 const fields=document.createElement('div');fields.hidden=true;
 const address=document.createElement('input');address.id='rule-to';address.placeholder='addr_test1…';
 const slider=document.createElement('input');slider.type='range';slider.min='1';slider.max='99';slider.value='30';slider.id='rule-pct';
 const label=document.createElement('label');
 label.textContent=t('Dirección del colaborador · Preprod','Partner address · Preprod','Endereço do parceiro · Preprod','Адрес партнёра · Preprod');
 const output=document.createElement('output');
 const update=()=>{
  fields.hidden=!check.checked;
  const n=total*BigInt(slider.value)/100n;
  output.textContent=slider.value+'% · '+n+' MS-TEST + 2 tADA → '+t('colaborador','partner','parceiro','партнёр')+' · '+(total-n)+' MS-TEST → '+t('tu comercio','your store','sua loja','ваш магазин');
 };
 label.append(address);slider.setAttribute('aria-label','%');
 fields.append(label,slider,output);el.append(box,fields);
 slider.oninput=check.onchange=update;update();
}
