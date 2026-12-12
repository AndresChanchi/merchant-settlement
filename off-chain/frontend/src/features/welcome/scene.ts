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
 el('proof-link').onclick=()=>choose('history');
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
  const gap=32;
  const shift=reduce.matches?0:(scrollY*.24)%gap;
  for(let x=0;x<=innerWidth+gap;x+=gap)for(let y=-gap;y<=innerHeight+gap;y+=gap){
   const d=Math.hypot(x-mouseX,y-shift-mouseY);
   const strength=reduce.matches?0:Math.exp(-d*d/34000);
   const offset=strength*12*Math.sin(d/32-t*2);
   bg.fillStyle=light?'#402677':'#bab6ff';
   bg.globalAlpha=.14+strength*.46;
   bg.beginPath();
   bg.arc(x+offset,y-shift+offset,.86+strength*1.4,0,tau);
   bg.fill();
  }
  const phase=Math.floor(t/3)%3;
  if(el('timeline').dataset.phase!==String(phase))el('timeline').dataset.phase=String(phase);
 }
 requestAnimationFrame(draw);
}
