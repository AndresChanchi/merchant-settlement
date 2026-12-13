import {en, type TranslationKey} from './en';
import {es} from './es';
export type {TranslationKey};
import {pt} from './pt';
import {ru} from './ru';
const dictionaries={en,es,pt,ru};
function locale(s:string|null){return s==='ru'||s==='es'||s==='pt'?s:'en'}
let language:keyof typeof dictionaries=locale(localStorage.getItem('ms:language'));
export function t(key:TranslationKey):string{return dictionaries[language][key]}
export function setLanguage(value:string){language=locale(value);localStorage.setItem('ms:language',language);applyLanguage()}
export function applyLanguage(){document.documentElement.lang=language;document.querySelectorAll<HTMLElement>('[data-i18n]').forEach(e=>{e.textContent=t(e.dataset.i18n as TranslationKey);});document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.lang===language)));}
