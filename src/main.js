import './style.css';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const TILE = 42, FLOOR = 455;

const levels = [
  ['CAT','Gato','🌳','Forest'],['DOG','Cachorro','🌳','Forest'],['FOX','Raposa','🌳','Forest'],['BEAR','Urso','🌳','Forest'],['BIRD','Pássaro','🌳','Forest'],
  ['COW','Vaca','🌾','Farm'],['PIG','Porco','🌾','Farm'],['HEN','Galinha','🌾','Farm'],['DUCK','Pato','🌾','Farm'],['GOAT','Cabra','🌾','Farm'],
  ['FISH','Peixe','🌊','Ocean'],['SHARK','Tubarão','🌊','Ocean'],['WHALE','Baleia','🌊','Ocean'],['CRAB','Caranguejo','🌊','Ocean'],['SEAL','Foca','🌊','Ocean'],
  ['LION','Leão','☀️','Safari'],['ZEBRA','Zebra','☀️','Safari'],['TIGER','Tigre','☀️','Safari'],['MONKEY','Macaco','☀️','Safari'],['GIRAFFE','Girafa','☀️','Safari']
];
const worldNames = {Forest:'FLORESTA',Farm:'FAZENDA',Ocean:'OCEANO',Safari:'SAFÁRI'};
const palettes = {
  Forest:{sky:'#87d3c5',far:'#5eae86',ground:'#3c865e',top:'#8bcf70',accent:'#f3cb63'},
  Farm:{sky:'#a9d9e8',far:'#a8c879',ground:'#9b7748',top:'#e3c16c',accent:'#e87854'},
  Ocean:{sky:'#67b9d5',far:'#368eaa',ground:'#276c83',top:'#68c8c2',accent:'#f5d36d'},
  Safari:{sky:'#f4c77d',far:'#d9a45f',ground:'#966c42',top:'#c8a45a',accent:'#f06f43'}
};

let levelIndex=0, totalCoins=0, lives=3, running=false, paused=false, completed=false;
let world=[], cameraX=0, player, letters=[], enemies=[], coins=[], keyObj=null, door, platforms=[];
let keys={left:false,right:false,jump:false}, jumpQueued=false, soundOn=true, audioCtx=null, toastTimer;
let lastTime=0, frame=0, timeLeft=20, hazards=[];

function makeLevel(index){
  const [word,meaning,emoji,worldKey]=levels[index], tier=Math.floor(index/5);
  const length=word.length, spacing=[390,370,345,320][tier], startX=250;
  const endX=startX+(length-1)*spacing+480;
  world={word,meaning,emoji,worldKey,width:endX+160,tier};
  platforms=[{x:0,y:FLOOR,w:world.width,h:100}];
  // Stepping platforms provide reachable, varied letter positions.
  for(let i=0;i<length;i++){
    const x=startX+i*spacing;
    const y= tier===0 ? [365,345,365,335,355][i%5] : tier===1 ? [350,315,365,325,350][i%5] : tier===2 ? [330,375,305,355,320][i%5] : [315,355,295,345,305,360,315][i%7];
    platforms.push({x:x-55,y,w:150,h:18});
  }
  // Extra small ledges add platforming routes without blocking the main path.
  for(let i=0;i<3+tier*2;i++){
    const x=520+i*390+(i%2)*90;
    platforms.push({x,y: i%2?300:390,w:100+(i%3)*18,h:16});
  }
  letters=[];
  for(let i=0;i<length;i++){
    const p=platforms[i+1];
    letters.push({char:word[i],x:p.x+75,y:p.y-38,correct:true,got:false,index:i,bob:i*.8});
    if(tier>=1 && i<length-1){
      const distract=['X','A','E','O','R','S','T','M'];
      letters.push({char:distract[(index+i*3)%distract.length],x:p.x+245,y:p.y-35,correct:false,got:false,bob:i*.4+2});
    }
  }
  // Perigos no chão: posicionados entre as plataformas de letras para exigir saltos.
  hazards=[];
  const hazardCount=5+tier*3;
  for(let i=0;i<hazardCount;i++){
    const x=520+i*((world.width-900)/Math.max(1,hazardCount-1));
    hazards.push({x,y:FLOOR-25,w:30+(i%3)*5,h:25,kind:i%2?'rock':'spikes'});
  }
  enemies=[];
  const enemyCount=[1,2,3,4][tier]+Math.floor(index%3===2?1:0);
  for(let i=0;i<enemyCount;i++){
    const x=650+i*((world.width-1000)/Math.max(1,enemyCount-1));
    enemies.push({x,y:FLOOR-30,w:31,h:28,min:x-95,max:x+95,vx:(i%2?1:-1)*(1.15+tier*.38),alive:true});
  }
  coins=[];
  for(let i=0;i<Math.max(5, length+2);i++){
    const x=380+i*280;
    coins.push({x,y:250+(i%3)*42,got:false});
  }
  player={x:70,y:FLOOR-48,w:32,h:44,vx:0,vy:0,onGround:false,invuln:0,face:1,spawnX:70};
  cameraX=0; keyObj=null; door={x:world.width-105,y:FLOOR-82,w:54,h:82};
  lives=3; completed=false; timeLeft=20; $('timer').textContent='20s'; $('timer').classList.remove('urgent');
  $('worldName').textContent=worldNames[worldKey];
  $('levelNow').textContent=index+1;
  $('lives').textContent='❤️❤️❤️';
  $('objectiveText').textContent=`Colete as letras para formar ${word}.`;
  $('progressFill').style.width='0%';
  renderSlots();
  toast(`Encontre as letras de ${word}!`);
}
function renderSlots(){
  const w=world?.word||'CAT';
  const got=letters.filter(l=>l.correct&&l.got).length;
  $('wordSlots').innerHTML=[...w].map((c,i)=>`<span class="letter-slot ${i<got?'filled':''}">${i<got?c:'?'}</span>`).join('');
}
function toast(msg){
  const el=$('toast');el.textContent=msg;el.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),1500);
}
function beep(freq=520,duration=.09,type='sine'){
  if(!soundOn)return;
  try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(.07,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration)}catch{}
}
function rects(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y}
function expectedIndex(){return letters.filter(l=>l.correct&&l.got).length}
function update(dt){
 if(!running||paused||completed)return;
 timeLeft=Math.max(0,timeLeft-dt/1000); $('timer').textContent=Math.ceil(timeLeft)+'s';
 $('timer').classList.toggle('urgent',timeLeft<=5);
 if(timeLeft<=0){running=false;$('gameOverScreen').classList.remove('hidden');$('gameOverScreen').querySelector('h2').textContent='TEMPO ESGOTADO!';$('gameOverScreen').querySelector('p').textContent='Os 20 segundos acabaram. Tente novamente!';return}
 frame++;
 const speed=3.7+world.tier*.22;
 player.vx=(keys.right?speed:0)-(keys.left?speed:0);
 if(player.vx)player.face=Math.sign(player.vx);
 if(jumpQueued&&player.onGround){player.vy=-11.8;player.onGround=false;beep(360,.08)}
 jumpQueued=false;
 player.vy=Math.min(player.vy+.52,13);
 const oldY=player.y;
 player.x=Math.max(0,Math.min(world.width-player.w,player.x+player.vx));
 player.y+=player.vy;player.onGround=false;
 for(const p of platforms){
   if(player.vy>=0&&oldY+player.h<=p.y+5&&player.y+player.h>=p.y&&player.x+player.w>p.x&&player.x<p.x+p.w){
     player.y=p.y-player.h;player.vy=0;player.onGround=true;
   }
 }
 if(player.y>H+100){hurt();}
 if(player.invuln>0)player.invuln-=dt;
 for(const h of hazards){
   if(rects(player,h)){hurt();break}
 }
 for(const e of enemies){
   if(!e.alive)continue;
   e.x+=e.vx;
   if(e.x<e.min||e.x+e.w>e.max)e.vx*=-1;
   if(player.invuln<=0&&rects(player,e)){hurt();break}
 }
 for(const c of coins)if(!c.got&&Math.abs((player.x+player.w/2)-c.x)<25&&Math.abs((player.y+player.h/2)-c.y)<35){c.got=true;totalCoins++;$('coins').textContent=totalCoins;beep(800,.07)}
 for(const l of letters){
   if(l.got)continue;
   const box={x:l.x-13,y:l.y-14,w:28,h:28};
   if(rects(player,box)){
     if(l.correct){
       const expected=world.word[expectedIndex()];
       if(l.char===expected){
         l.got=true;beep(650+expectedIndex()*55,.12);renderSlots();
         const count=expectedIndex();$('progressFill').style.width=(count/world.word.length*100)+'%';
         if(count===world.word.length){keyObj={x:Math.min(world.width-260,player.x+240),y:FLOOR-68,got:false};toast('Palavra completa! Pegue a chave! 🔑');$('objectiveText').textContent='Muito bem! Pegue a chave dourada.';beep(950,.2)}
         else toast(`Boa! Próxima letra: ${world.word[count]}`);
       }else toast(`Quase! Procure a letra ${expected}.`);
     }else toast('Essa letra não faz parte da palavra!');
   }
 }
 if(keyObj&&!keyObj.got&&rects(player,{x:keyObj.x,y:keyObj.y,w:25,h:35})){keyObj.got=true;toast('Chave encontrada! Vá até a porta!');$('objectiveText').textContent='A porta está aberta! Corra até ela.';beep(1000,.2)}
 if(keyObj?.got&&rects(player,door)){completeLevel()}
 cameraX=Math.max(0,Math.min(world.width-W,player.x-W*.36));
}
function hurt(){
 if(player.invuln>0)return;
 lives--; $('lives').textContent='❤️'.repeat(lives)+'🖤'.repeat(3-lives);beep(140,.2,'sawtooth');
 if(lives<=0){running=false;$('gameOverScreen').classList.remove('hidden');return}
 player.x=player.spawnX;player.y=FLOOR-player.h;player.vx=0;player.vy=0;player.invuln=1300;cameraX=Math.max(0,player.x-W*.36);toast('Cuidado! Você perdeu uma vida.');
}
function completeLevel(){
 if(completed)return;completed=true;beep(700,.12);setTimeout(()=>beep(900,.18),100);running=false;
 $('completeTitle').textContent=`${world.word}!`;
 $('completeText').textContent=`${world.emoji} ${world.meaning} em inglês é ${world.word}.`;
 $('nextBtn').textContent=levelIndex===19?'VER RESULTADO 🏆':'PRÓXIMA FASE ➜';
 $('completeScreen').classList.remove('hidden');
}
function nextLevel(){
 $('completeScreen').classList.add('hidden');
 if(levelIndex>=19){$('winScreen').classList.remove('hidden');return}
 levelIndex++;makeLevel(levelIndex);running=true;paused=false;
}
function roundRect(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function drawBackground(){
 const pal=palettes[world.worldKey];ctx.fillStyle=pal.sky;ctx.fillRect(0,0,W,H);
 // soft clouds
 for(let i=0;i<7;i++){let x=((i*190-cameraX*.18)%(W+160)+W+160)%(W+160)-70;ctx.fillStyle='#ffffff75';roundRect(x,70+(i%3)*35,70,18,10,'#ffffff70');ctx.fillRect(x+15,60+(i%3)*35,35,20)}
 ctx.fillStyle=pal.far;
 for(let i=0;i<12;i++){let x=((i*145-cameraX*.35)%(W+180)+W+180)%(W+180)-70;ctx.beginPath();ctx.arc(x,390,65+(i%3)*10,Math.PI,0);ctx.fill()}
 // themed silhouettes
 for(let i=0;i<10;i++){
   const x=((i*210-cameraX*.55)%(W+240)+W+240)%(W+240)-80;
   if(world.worldKey==='Ocean'){ctx.fillStyle='#d5f0e8';ctx.beginPath();ctx.arc(x,360,24,Math.PI,0);ctx.fill();ctx.fillRect(x-24,360,48,55)}
   else if(world.worldKey==='Farm'){ctx.fillStyle='#6b9c58';ctx.fillRect(x+22,320,8,80);ctx.fillStyle='#4e8c53';ctx.beginPath();ctx.arc(x+25,315,32,0,7);ctx.fill()}
   else if(world.worldKey==='Safari'){ctx.fillStyle='#8a6944';ctx.fillRect(x+25,300,12,100);ctx.fillRect(x,320,65,9);ctx.fillRect(x+8,302,9,28);ctx.fillRect(x+50,302,9,28)}
   else{ctx.fillStyle='#347e5d';ctx.fillRect(x+24,325,10,75);ctx.fillStyle='#2f8b62';ctx.beginPath();ctx.arc(x+29,310,35,0,7);ctx.fill()}
 }
}
function draw(){
 if(!world)return;
 drawBackground();ctx.save();ctx.translate(-cameraX,0);
 const pal=palettes[world.worldKey];
 // ground and ledges
 for(const p of platforms){ctx.fillStyle=pal.ground;ctx.fillRect(p.x,p.y,p.w,p.h);ctx.fillStyle=pal.top;ctx.fillRect(p.x,p.y,p.w,7);for(let x=p.x+10;x<p.x+p.w-5;x+=25){ctx.fillStyle='#ffffff18';ctx.fillRect(x,p.y+14,9,5)}}
 // finish door
 ctx.fillStyle=keyObj?.got?'#f6c85d':'#52656a';ctx.fillRect(door.x,door.y,door.w,door.h);ctx.fillStyle='#283f45';ctx.fillRect(door.x+8,door.y+9,door.w-16,door.h-9);ctx.fillStyle=keyObj?.got?'#ffe59a':'#849391';ctx.beginPath();ctx.arc(door.x+door.w-12,door.y+44,4,0,7);ctx.fill();ctx.fillStyle='#fff';ctx.font='bold 12px Nunito';ctx.fillText('EXIT',door.x+9,door.y-8);
 // coins
 for(const c of coins)if(!c.got){ctx.fillStyle='#f8d45f';ctx.beginPath();ctx.arc(c.x,c.y,10+Math.sin(frame*.1+c.x)*1.5,0,7);ctx.fill();ctx.strokeStyle='#bd7a2d';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#a56a27';ctx.font='bold 10px Nunito';ctx.fillText('$',c.x-3,c.y+4)}
 // letters
 for(const l of letters)if(!l.got){const y=l.y+Math.sin(frame*.07+l.bob)*5;roundRect(l.x-15,y-16,30,31,8,l.correct?'#fff2c9':'#d7e6df');ctx.strokeStyle=l.correct?'#e5a53e':'#7b9991';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=l.correct?'#29434a':'#607b76';ctx.font='900 18px Nunito';ctx.textAlign='center';ctx.fillText(l.char,l.x,y+6)}
 // key
 if(keyObj&&!keyObj.got){ctx.font='30px serif';ctx.fillText('🔑',keyObj.x,keyObj.y+27)}
 // hazards
 for(const h of hazards){
   if(h.kind==='spikes'){ctx.fillStyle='#d95b4d';ctx.beginPath();ctx.moveTo(h.x,h.y+h.h);ctx.lineTo(h.x+h.w/2,h.y);ctx.lineTo(h.x+h.w,h.y+h.h);ctx.fill();ctx.fillStyle='#ffd3a5';ctx.fillRect(h.x+4,h.y+h.h-5,h.w-8,4)}
   else{ctx.fillStyle='#7d7467';ctx.beginPath();ctx.ellipse(h.x+h.w/2,h.y+h.h/2,h.w/2,h.h/2,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#a9a092';ctx.beginPath();ctx.ellipse(h.x+h.w/2-4,h.y+7,7,4,-.4,0,Math.PI*2);ctx.fill()}
 }
 // enemies
 for(const e of enemies)if(e.alive){ctx.fillStyle='#6b4c87';roundRect(e.x,e.y+5,e.w,e.h-5,10,'#754c8c');ctx.fillStyle='#f3d4a4';ctx.fillRect(e.x+6,e.y+10,5,6);ctx.fillRect(e.x+20,e.y+10,5,6);ctx.fillStyle='#24353b';ctx.fillRect(e.x+8,e.y+12,2,3);ctx.fillRect(e.x+22,e.y+12,2,3);ctx.fillStyle='#513967';ctx.fillRect(e.x+5,e.y+e.h-2,7,5);ctx.fillRect(e.x+21,e.y+e.h-2,7,5)}
 // player - fox explorer (sempre desenhado; invulnerabilidade não o faz desaparecer)
 {
   const x=player.x,y=player.y;ctx.save();if(player.face<0){ctx.translate(x*2+player.w,0);ctx.scale(-1,1);ctx.translate(-x,0)}
   ctx.fillStyle='#e77e43';roundRect(x+4,y+12,25,29,8,'#e77e43');ctx.fillStyle='#f7c58b';roundRect(x+9,y+24,16,14,6,'#f7c58b');
   ctx.fillStyle='#e77e43';ctx.beginPath();ctx.moveTo(x+5,y+16);ctx.lineTo(x+2,y-1);ctx.lineTo(x+15,y+8);ctx.fill();ctx.beginPath();ctx.moveTo(x+18,y+8);ctx.lineTo(x+30,y-2);ctx.lineTo(x+28,y+18);ctx.fill();
   ctx.fillStyle='#f5d5b2';ctx.beginPath();ctx.moveTo(x+5,y+5);ctx.lineTo(x+5,y+1);ctx.lineTo(x+10,y+8);ctx.fill();ctx.beginPath();ctx.moveTo(x+23,y+7);ctx.lineTo(x+29,y+1);ctx.lineTo(x+28,y+9);ctx.fill();
   ctx.fillStyle='#243c43';ctx.fillRect(x+10,y+17,3,4);ctx.fillRect(x+23,y+17,3,4);ctx.fillRect(x+16,y+23,5,3);
   ctx.fillStyle='#f4d16b';ctx.fillRect(x+8,y+39,8,5);ctx.fillRect(x+21,y+39,8,5);ctx.restore();
 }
 ctx.restore();
 // level distance indicator
 ctx.fillStyle='#14313a';ctx.fillRect(14,14,140,8);ctx.fillStyle='#f4c95d';ctx.fillRect(14,14,140*(player.x/world.width),8);
 ctx.fillStyle='#15343d';ctx.font='bold 11px Nunito';ctx.fillText('AVANCE',14,36);
}
function loop(t){const dt=Math.min(32,t-lastTime||16);lastTime=t;update(dt);draw();requestAnimationFrame(loop)}
function start(){$('startScreen').classList.add('hidden');running=true;paused=false;audioCtx?.resume?.()}
function togglePause(){if(!running&&!paused)return;paused=!paused;$('pauseScreen').classList.toggle('hidden',!paused);$('pauseBtn').textContent=paused?'▶ CONTINUAR':'Ⅱ PAUSAR'}
function setKey(k,v){if(k==='left')keys.left=v;if(k==='right')keys.right=v;if(k==='jump'&&v)jumpQueued=true}
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();
 if(['arrowleft','arrowright','arrowup',' ','a','d','w'].includes(k))e.preventDefault();
 if(k==='arrowleft'||k==='a')keys.left=true;if(k==='arrowright'||k==='d')keys.right=true;
 if((k==='arrowup'||k==='w'||k===' ')&&!e.repeat)jumpQueued=true;
 if(k==='escape')togglePause();
});
window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(k==='arrowleft'||k==='a')keys.left=false;if(k==='arrowright'||k==='d')keys.right=false});
document.querySelectorAll('[data-key]').forEach(btn=>{
 const k=btn.dataset.key;
 btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);setKey(k,true)});
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(ev,()=>setKey(k,false));
});
$('startBtn').onclick=start;$('pauseBtn').onclick=togglePause;$('resumeBtn').onclick=()=>{paused=false;$('pauseScreen').classList.add('hidden');$('pauseBtn').textContent='Ⅱ PAUSAR'};
$('nextBtn').onclick=nextLevel;$('retryBtn').onclick=()=>{$('gameOverScreen').classList.add('hidden');makeLevel(levelIndex);running=true};
$('againBtn').onclick=()=>{$('winScreen').classList.add('hidden');levelIndex=0;totalCoins=0;$('coins').textContent='0';makeLevel(0);$('startScreen').classList.remove('hidden');running=false};
$('helpBtn').onclick=()=>{$('helpScreen').classList.remove('hidden');paused=true};$('closeHelp').onclick=$('gotItBtn').onclick=()=>{$('helpScreen').classList.add('hidden');paused=false};
$('soundBtn').onclick=()=>{soundOn=!soundOn;$('soundBtn').textContent=soundOn?'🔊':'🔇';if(soundOn)beep(550)};
makeLevel(0);requestAnimationFrame(loop);
