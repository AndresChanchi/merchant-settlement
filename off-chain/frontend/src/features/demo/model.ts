import {element} from '../../app/view';
import {t,type TranslationKey} from '../../shared/i18n';
let stage=0;
const titles=['demo0','demo1','demo2'] as const;
const descriptions=['demo0Copy','demo1Copy','demo2Copy'] as const;
export function renderDemo(){element('demo-flow').dataset.stage=String(stage);element('demo-index').textContent=`0${stage+1} / 03`;element('demo-heading').textContent=t(titles[stage]!);element('demo-copy').textContent=t(descriptions[stage]!);element('demo-amount').hidden=stage===2;element('demo-net').hidden=stage!==2;(element('demo-next') as HTMLButtonElement).disabled=stage===2;}
export function bindDemo(){element('demo-next').addEventListener('click',()=>{stage=Math.min(2,stage+1);renderDemo();});element('demo-reset').addEventListener('click',()=>{stage=0;renderDemo();});element('learn').addEventListener('click',()=>element('demo').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));renderDemo();}
