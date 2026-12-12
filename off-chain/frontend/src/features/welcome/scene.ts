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
 const field=surface('field'),art=surface('knot');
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
  if(document.body.dataset.view!=='overview'||!art.canvas.clientWidth)return;
  const w=art.canvas.clientWidth,h=art.canvas.clientHeight,c=art.ctx;
  c.clearRect(0,0,w,h);
  dx+=((mouseX<0?0:mouseX/innerWidth-.5)-dx)*.09;
  dy+=((mouseY<0?0:mouseY/innerHeight-.5)-dy)*.09;
  c.save();
  c.translate(w/2,h/2);
  c.rotate(-.42+Math.sin(t*.35)*.1+(reduce.matches?0:dx*.23));
  const scale=Math.min(w,h)*.305;
  const lines=[];
  for(let i=0;i<196;i++){
   const u=i*tau/196,phase=3*u+t*.47;
   const lift=Math.sin(phase);
   const r=scale*(1+.14*Math.cos(phase));
   const a=u+.21*Math.cos(phase);
   const width=scale*(.17+.10*Math.sin(phase+.5));
   lines.push({u,r,lift,a,width});
  }
  for(const {u,r,lift,a,width} of lines.sort((x,y)=>x.lift-y.lift)){
   const x=r*Math.cos(u),y=r*Math.sin(u);
   c.beginPath();
   c.ellipse(x,y,width,width*(.54+.29*lift),a+(reduce.matches?0:dy*.55),0,tau);
   const mix=(Math.cos(u-t*.38)+1)/2;
   c.strokeStyle='hsl('+(250+mix*115)+',94%,'+((light?48:69)+lift*9)+'%)';
   c.globalAlpha=.48+lift*.24;
   c.lineWidth=1.15;
   c.stroke();
  }
  c.globalAlpha=1;
  c.fillStyle=light?'#f64a18':'#ffcd6c';
  const a=t*.8;
  const r=scale*(1+.14*Math.cos(3*a+t*.47));
  c.beginPath();c.arc(r*Math.cos(a),r*Math.sin(a),6,0,tau);c.fill();
  c.restore();
  const lang=document.documentElement.lang==='es';
  const idx=Math.floor(t/4)%3;
  const labels=lang?[['Factura','El comercio cobra'],['Pago','El cliente acepta'],['Liquidación','El comercio recibe']]:
   [['Invoice','Merchant requests'],['Payment','Customer approves'],['Settlement','Merchant receives']];
  const [name,description]=labels[idx];
  if(el('phase-name').textContent!==name){
   el('phase-name').textContent=name;
   el('phase-copy').textContent=description;
  }
 }
 requestAnimationFrame(draw);
}
