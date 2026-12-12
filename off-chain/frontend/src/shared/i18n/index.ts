import {en, type TranslationKey} from './en';
import {es} from './es';
export type {TranslationKey};
let language: 'en'|'es'=localStorage.getItem('ms:language')==='es'?'es':'en';
export function t(key:TranslationKey):string{return (language==='es'?es:en)[key];}
export function setLanguage(value:string){language=value==='es'?'es':'en';localStorage.setItem('ms:language',language);applyLanguage();}
export function applyLanguage(){document.documentElement.lang=language;document.querySelectorAll<HTMLElement>('[data-i18n]').forEach(e=>{e.textContent=t(e.dataset.i18n as TranslationKey);});document.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach(e=>e.setAttribute('aria-pressed',String(e.dataset.lang===language)));}
