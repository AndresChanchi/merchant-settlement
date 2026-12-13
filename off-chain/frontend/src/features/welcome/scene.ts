import {phrase} from '../../shared/i18n/phrases';
import {element as el} from '../../app/view';

function surface(id:string){
 const canvas=el(id) as HTMLCanvasElement;
 const ctx=canvas.getContext('2d')!;
 function resize(){
  const d=Math.min(devicePixelRatio,2);
  canvas.width=canvas.clientWidth*d;
  canvas.height=canvas.clientHeight*d;
  ctx.setTransform(d,0,0,d,0,0);
 }
 new ResizeObserver(resize).observe(canvas);
 resize();
 return {canvas,ctx};
}
export function welcome(){
 const roles=el('choose-role') as HTMLDialogElement;
 document.querySelectorAll<HTMLElement>('.sheet .x').forEach(b=>b.onclick=()=>b.closest('dialog')?.close());
 function choose(mode:string){
  const picker=el('journey-mode') as HTMLSelectElement;
  picker.value=mode;
  picker.dispatchEvent(new Event('change'));
  roles.showModal();
 }
 el('try-now').onclick=()=>choose('practice');
 el('proof-link').onclick=()=>{
  const picker=el('journey-mode') as HTMLSelectElement;
  picker.value=picker.value==='history'?'practice':'history';
  picker.dispatchEvent(new Event('change'));
  el('proof-link').textContent=picker.value==='history'?(phrase('Practicar','Practice','Praticar','Тренировка')):(phrase('Ver recibos','View receipts','Ver recibos','Чеки'));
 };
 roles.addEventListener('close',()=>{el('proof-link').textContent=phrase('Ver recibos','View receipts','Ver recibos','Чеки')});
 roles.querySelectorAll('button[data-demo-role]').forEach(b=>b.addEventListener('click',()=>roles.close(),true));
 const field=surface('field');
 let mouseX=-500,mouseY=-500,dx=0,dy=0,last=0;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 addEventListener('pointermove',e=>{mouseX=e.clientX;mouseY=e.clientY});
 const tau=Math.PI*2;
 function draw(time:number){
  requestAnimationFrame(draw);
  if(document.hidden||time-last<(reduce.matches?450:33))return;
  last=time;
  const t=reduce.matches?0:time/1000;
  const light=document.documentElement.dataset.theme==='light';
  const bg=field.ctx;
  bg.clearRect(0,0,innerWidth,innerHeight);
  const gap=46;
  const shift=reduce.matches?0:(scrollY*.18)%gap;
  bg.lineWidth=1;
  for(let row=-3;row<innerHeight/gap+4;row++){
   bg.beginPath();
   for(let x=-8;x<=innerWidth+8;x+=8){
    const y=row*gap-shift;
    const wave=Math.sin(x/178+row*.25-t*.22)*22+Math.cos(x/82+t*.18)*6;
    const near=reduce.matches?0:Math.exp(-((x-mouseX)**2+(y-mouseY)**2)/41000);
    bg.lineTo(x,y+wave+near*29*Math.sin((x-mouseX)/69));
   }
   bg.strokeStyle=light?'#58317e':row%4===0?'#99e5c9':'#b6adff';
   bg.globalAlpha=.085;bg.stroke();
   if(!reduce.matches&&row%4===0){
    bg.setLineDash([48,innerWidth+120]);bg.lineDashOffset=-((t*46+row*170)%(innerWidth+168));
    bg.globalAlpha=.34;bg.stroke();bg.setLineDash([]);
   }
  }
  const phase=Math.floor(t/3)%4;
  if(el('timeline').dataset.phase!==String(phase))el('timeline').dataset.phase=String(phase);
 }
 requestAnimationFrame(draw);
}
