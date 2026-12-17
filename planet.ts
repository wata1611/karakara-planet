export function createScene(canvas: HTMLCanvasElement){
 const c=canvas.getContext('2d')!
 const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
 let seed=42
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const stars=Array.from({length:360},()=>[rand(),rand(),rand()])
 const rocks=Array.from({length:48},()=>[rand()*300-150,rand()*300-150,3+rand()*16])
 const dust=Array.from({length:9500},()=>[rand()*300-150,rand()*300-150,rand()*2])
 const drops:number[][]=[]
 function oval(x:number,y:number,r:number,h:number,color:string){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fill()
 }
 function sparkle(x:number,y:number,r:number,color:string){
  c.save();c.translate(x,y);c.fillStyle=color;c.beginPath();c.moveTo(0,-r)
  for(let i=0;i<4;i++){c.quadraticCurveTo(0,0,r,0);c.rotate(Math.PI/2)}
  c.fill();c.restore()
 }
 const surface=document.createElement('canvas')
 surface.width=surface.height=600
 const s=surface.getContext('2d')!
 let last=-1
 function texture(p:number){
  if(last===p)return
  last=p
  s.setTransform(2,0,0,2,300,300)
  s.fillStyle='#df925c';s.fillRect(-150,-150,300,300)
  s.globalAlpha=p;s.fillStyle='#36bbdf';s.fillRect(-150,-150,300,300);s.globalAlpha=1
  for(let i=0;i<8;i++){
   const x=136*Math.cos(i*2.4),y=126*Math.sin(i*2.4)
   s.beginPath()
   for(let j=0;j<180;j++){
    const a=j*Math.PI/90,r=55+14*Math.sin(a*3+i)+7*Math.cos(a*7)+3*Math.sin(a*17+i)
    s.lineTo(x+r*Math.cos(a),y+r*Math.sin(a))
   }
   s.fillStyle=i%2?'#bd6840':'#efad68';s.fill()
   s.globalAlpha=p;s.fillStyle=i%2?'#48b780':'#96dc76';s.fill();s.globalAlpha=1
  }
  s.globalAlpha=1-p
  for(const [x,y,r] of rocks){
   if(Math.abs(x)<81&&Math.abs(y)<49)continue
   for(const [k,col] of ['#ffcb8880','#95442888','#b85c363f'].entries()){
    s.beginPath();s.ellipse(x,y+3-k*2,r,r*.7,x*y/20000,0,7);s.fillStyle=col;s.fill()
   }
  }
  s.globalAlpha=1
  for(const [x,y,r] of dust){s.fillStyle=r>1?'#fff5cb25':'#49213630';s.fillRect(x,y,r,r)}
  const g=s.createRadialGradient(-55,-66,10,-26,-31,189)
  ;['#ffefb966','#ffe3a511','#40113688','#ffd18f55'].forEach((v,i)=>g.addColorStop([0,.55,.91,1][i],v))
  s.fillStyle=g;s.fillRect(-150,-150,300,300)
 }
 return (t:number,dt:number,p:number,power:number)=>{
  const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,2)
  if(canvas.width!==Math.floor(w*d)||canvas.height!==Math.floor(h*d)){canvas.width=w*d;canvas.height=h*d}
  c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h)
  stars.forEach(([x,y,r],i)=>{
   c.globalAlpha=calm?.8:.6+.35*Math.sin(t+i)
   if(r>.96)sparkle(x*w,y*h,4+r*2,i%2?'#ffe4a6':'#97dafa')
   else oval(x*w,y*h,r*1.45,r*1.45,'#deeaff')
  })
  c.globalAlpha=1
  const scale=Math.min(w/460,h/850,1.32)
  c.translate(w/2,h*.47+(calm?0:4*Math.sin(t*1.5)));c.scale(scale,scale)
  c.save();c.rotate(-.32);c.strokeStyle='#a6bef366';c.setLineDash([4,6])
  c.beginPath();c.ellipse(0,0,238,78,0,0,7);c.stroke()
  oval(198,-43,14,14,'#aaa5e5');oval(195,-46,11,11,'#dfdaff');c.restore()
  sparkle(-161,-103,14,'#ffe19a');sparkle(162,73,10,'#afffff')
  if(p>.9){ // 満開間近〜達成で虹のアーチ
   const fade=Math.min(1,(p-.9)*10)
   c.save();c.lineWidth=9
   ;['#ff8fa3','#ffb26b','#ffe066','#8fe388','#6bcbef','#b39df0'].forEach((col,i)=>{
    c.globalAlpha=.34*fade;c.strokeStyle=col
    c.beginPath();c.arc(0,26,196-i*10,Math.PI*1.08,Math.PI*1.92);c.stroke()
   })
   c.restore()
  }
  c.save()
  c.shadowColor=p>.5?'#52fff5':'#ff9862';c.shadowBlur=p===1?65:25
  oval(0,0,148,148,'#ffc08b');c.shadowBlur=0;c.clip()
  texture(Math.round(p*100)/100);c.drawImage(surface,-150,-150,300,300)
  c.globalAlpha=p*.85
  for(let i=0;i<6;i++){
   const x=(i*134+t*9)%420-210,y=(i%2?1:-1)*(66+i*11)
   oval(x,y,39,7,'white');oval(x+4,y-6,17,11,'white')
  }
  c.restore()
  for(const x of [-1,1]){
   oval(x*60,22,15,7,'#ff9190bb');oval(x*43,0,7,11,'#382033');oval(x*43-2,-4,2,2,'white')
  }
  c.strokeStyle='#382033';c.lineWidth=5;c.lineCap='round';c.beginPath();c.moveTo(-13,22);c.quadraticCurveTo(0,5+p*40,13,22);c.stroke()
  if(p===1){
   for(let i=0;i<10;i++)sparkle(215*Math.cos(i*2.7+t*.15),215*Math.sin(i*2.7+t*.15),6+3*Math.sin(t*2+i),i%2?'#ffe19a':'#afffff')
  }
  if(p===1)for(let i=0;i<14;i++){
   const a=i*2.4,r=173+24*Math.sin(t*3+i),x=r*Math.cos(a),y=r*Math.sin(a)
   for(let j=0;j<5;j++)oval(x+7*Math.cos(j*1.257),y+7*Math.sin(j*1.257),5,5,i%2?'#ffabbf':'white')
   oval(x,y,4,4,'gold')
  }
  for(let n=power*dt*200;n>0;n--)if(Math.random()<n)drops.push([Math.random()*360-170,-240,340+Math.random()*260])
  c.strokeStyle='#83e6ff';c.lineWidth=2
  for(let i=drops.length-1;i>=0;i--){
   const a=drops[i];a[1]+=a[2]*dt;a[0]-=dt*32
   c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(a[0]-2,a[1]+15);c.stroke()
   if(a[1]>140||Math.hypot(a[0],a[1])<142||!p&&!power)drops.splice(i,1)
  }
 }
}
