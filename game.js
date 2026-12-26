(() => {
  const canvas = document.querySelector('#game'), ctx = canvas.getContext('2d');
  const $ = id => document.querySelector(id.startsWith('#') ? id : '#'+id);
  const shell = document.querySelector('.game-shell');
  let W = innerWidth, H = innerHeight, dpr = 1, last = 0, running = false, paused = false, ended = false;
  let distance = 0, score = 0, speed = 0, nitro = 100, playerX = 0, steer = 0, shake = 0, flash = 0;
  let objects = [], roadPhase = 0, spawnTimer = 0, toastTimer = 0, comboTimer = 0, comboCount = 0;
  let soundOn = false, nitroOn = false, keys = {};
  const finishKm = 5, lane = [-.62, 0, .62];
  const rand = (a,b) => a + Math.random()*(b-a);
  function resize(){W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);canvas.style.width=W+'px';canvas.style.height=H+'px';ctx.setTransform(dpr,0,0,dpr,0,0);}
  addEventListener('resize',resize);resize();
  function center(t){return W*.5+Math.sin(roadPhase+(1-t)*2.6)*W*.10*(.25+t);}
  function roadWidth(t){return W*(.035+.47*t);}
  function sky(){
    const h=H*.37,g=ctx.createLinearGradient(0,0,0,h+30);g.addColorStop(0,'#1c2035');g.addColorStop(.48,'#493044');g.addColorStop(.78,'#b45d57');g.addColorStop(1,'#e3a276');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    const sunX=W*.72,sunY=H*.31,sunR=Math.min(W,H)*.075,halo=ctx.createRadialGradient(sunX,sunY,2,sunX,sunY,sunR*2.7);halo.addColorStop(0,'rgba(255,209,154,.55)');halo.addColorStop(1,'rgba(255,151,117,0)');ctx.fillStyle=halo;ctx.fillRect(sunX-sunR*3,sunY-sunR*3,sunR*6,sunR*6);ctx.fillStyle='#ffcb9c';ctx.beginPath();ctx.arc(sunX,sunY,sunR,0,Math.PI*2);ctx.fill();
    mountainLayer(h*.9,'#29283c',.18,7);mountainLayer(h*1.04,'#343044',.31,9);mountainLayer(h*1.12,'#50404a',.42,12);
    const mist=ctx.createLinearGradient(0,h*.8,0,H*.52);mist.addColorStop(0,'rgba(241,155,127,0)');mist.addColorStop(1,'rgba(229,161,136,.34)');ctx.fillStyle=mist;ctx.fillRect(0,h*.75,W,H*.2);
  }
  function mountainLayer(base,color,amp,seed){
    ctx.beginPath();ctx.moveTo(0,H*.48);ctx.lineTo(0,base);for(let i=0;i<=36;i++){let x=i*W/36,n=Math.sin(i*1.71+seed)*.58+Math.sin(i*.47+seed*3)*.42,peak=Math.pow(Math.max(0,Math.sin(i*.81+seed*2)),4)*H*.11;ctx.lineTo(x,base-n*H*amp-peak);}ctx.lineTo(W,H*.5);ctx.closePath();ctx.fillStyle=color;ctx.fill();
    ctx.beginPath();for(let i=0;i<=36;i++){let x=i*W/36,n=Math.sin(i*1.71+seed)*.58+Math.sin(i*.47+seed*3)*.42,peak=Math.pow(Math.max(0,Math.sin(i*.81+seed*2)),4)*H*.11,y=base-n*H*amp-peak;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.strokeStyle='rgba(255,193,158,.11)';ctx.lineWidth=1;ctx.stroke();
  }
  function terrain(){
    let g=ctx.createLinearGradient(0,H*.34,0,H);g.addColorStop(0,'#493c47');g.addColorStop(.35,'#253537');g.addColorStop(1,'#18262b');ctx.fillStyle=g;ctx.fillRect(0,H*.35,W,H*.65);
    for(let side of [-1,1])for(let i=0;i<42;i++){
      const t=((i/42+(distance*.00009)%1)%1),scale=.1+t*t*1.5,x=center(t)+side*(roadWidth(t)*.67+scale*(5+(i*37)%76)),y=H*.35+(H*.62)*t;if(x< -30||x>W+30)continue;
      ctx.fillStyle=i%3===0?'#202c31':'#1c292e';ctx.beginPath();ctx.moveTo(x,y-scale*55);ctx.lineTo(x-scale*15,y+2);ctx.lineTo(x+scale*15,y+2);ctx.closePath();ctx.fill();
      if(t>.18&&i%5===0){ctx.fillStyle='#ffc38b';ctx.globalAlpha=.22+t*.6;ctx.fillRect(x+side*scale*12,y-scale*13,Math.max(1,scale*2),Math.max(1,scale*2));ctx.globalAlpha=1;}
    }
  }
  function road(){
    const horizon=H*.36,bands=100;
    for(let i=0;i<bands;i++){
      let t0=i/bands,t1=(i+1)/bands,y0=horizon+(H-horizon)*t0,y1=horizon+(H-horizon)*t1,c0=center(t0),c1=center(t1),w0=roadWidth(t0),w1=roadWidth(t1);
      ctx.fillStyle=i%2?'#8f5c50':'#a16a55';ctx.beginPath();ctx.moveTo(c0-w0*1.12,y0);ctx.lineTo(c0+w0*1.12,y0);ctx.lineTo(c1+w1*1.12,y1+1);ctx.lineTo(c1-w1*1.12,y1+1);ctx.closePath();ctx.fill();
      ctx.fillStyle=i%4<2?'#35343d':'#38363f';ctx.beginPath();ctx.moveTo(c0-w0,y0);ctx.lineTo(c0+w0,y0);ctx.lineTo(c1+w1,y1+1);ctx.lineTo(c1-w1,y1+1);ctx.closePath();ctx.fill();
      ctx.strokeStyle='rgba(245,213,181,.74)';ctx.lineWidth=Math.max(.6,t1*2);ctx.beginPath();ctx.moveTo(c0-w0*.96,y0);ctx.lineTo(c1-w1*.96,y1);ctx.moveTo(c0+w0*.96,y0);ctx.lineTo(c1+w1*.96,y1);ctx.stroke();
      if(((distance*.005+i/10)%1)>.42){ctx.strokeStyle=`rgba(242,218,191,${.35+t1*.36})`;ctx.lineWidth=Math.max(.6,t1*3);ctx.beginPath();ctx.moveTo(c0,y0);ctx.lineTo(c1,y1);ctx.stroke();}
      if(i%8<4){ctx.fillStyle='rgba(210,119,92,.68)';for(let side of [-1,1]){ctx.beginPath();ctx.moveTo(c0+side*w0*.99,y0);ctx.lineTo(c0+side*w0*1.035,y0);ctx.lineTo(c1+side*w1*1.035,y1);ctx.lineTo(c1+side*w1*.99,y1);ctx.closePath();ctx.fill();}}
    }
    for(let side of [-1,1]){ctx.beginPath();for(let i=0;i<=35;i++){let t=i/35,x=center(t)+side*roadWidth(t)*1.13,y=H*.36+(H*.64)*t-(3+t*12);if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.strokeStyle='rgba(206,196,182,.68)';ctx.lineWidth=1.5;ctx.stroke();for(let i=0;i<16;i++){let t=i/16,x=center(t)+side*roadWidth(t)*1.13,y=H*.36+(H*.64)*t;if(t>.15){ctx.strokeStyle='rgba(204,194,179,.35)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y-2-t*12);ctx.lineTo(x,y+3+t*10);ctx.stroke();}}}
  }
  function roadside(){for(let i=0;i<20;i++){let t=((i/20+((distance*.00022)%1))%1);if(t<.025)continue;const y=H*.36+(H*.64)*t,s=.45+t*1.9;for(let side of [-1,1]){let x=center(t)+side*roadWidth(t)*1.09;ctx.fillStyle='#b8aa9a';ctx.fillRect(x-s,y-s*7,s*1.4,s*8);ctx.fillStyle='#ffca94';ctx.shadowColor='#ffad7b';ctx.shadowBlur=5*t;ctx.fillRect(x-s,y-s*6,s*1.4,s*1.3);ctx.shadowBlur=0;}}}
  function drawCar(x,y,w,h,color,player=false){
    ctx.save();ctx.translate(x,y);ctx.fillStyle='rgba(8,9,15,.55)';ctx.beginPath();ctx.ellipse(0,h*.02,w*.64,h*.12,0,0,Math.PI*2);ctx.fill();
    if(player){const glow=ctx.createRadialGradient(0,-h*.02,1,0,-h*.02,w*.85);glow.addColorStop(0,'rgba(239,71,65,.25)');glow.addColorStop(1,'rgba(239,71,65,0)');ctx.fillStyle=glow;ctx.fillRect(-w,-h*.2,w*2,h*.45);}
    ctx.fillStyle='#111318';ctx.beginPath();ctx.roundRect(-w*.54,-h*.23,w*.17,h*.48,w*.04);ctx.roundRect(w*.37,-h*.23,w*.17,h*.48,w*.04);ctx.fill();
    let body=ctx.createLinearGradient(-w*.5,0,w*.5,0);body.addColorStop(0,shade(color,-27));body.addColorStop(.2,color);body.addColorStop(.58,shade(color,18));body.addColorStop(1,shade(color,-38));ctx.fillStyle=body;ctx.beginPath();ctx.moveTo(-w*.48,-h*.18);ctx.lineTo(-w*.43,-h*.62);ctx.quadraticCurveTo(-w*.4,-h*.83,-w*.22,-h*.91);ctx.lineTo(w*.22,-h*.91);ctx.quadraticCurveTo(w*.41,-h*.82,w*.44,-h*.6);ctx.lineTo(w*.49,-h*.18);ctx.quadraticCurveTo(w*.47,-h*.03,w*.31,0);ctx.lineTo(-w*.31,0);ctx.quadraticCurveTo(-w*.47,-h*.03,-w*.48,-h*.18);ctx.fill();
    const glass=ctx.createLinearGradient(0,-h*.87,0,-h*.48);glass.addColorStop(0,'#1c2734');glass.addColorStop(.52,'#41505b');glass.addColorStop(1,'#17202a');ctx.fillStyle=glass;ctx.beginPath();ctx.moveTo(-w*.3,-h*.79);ctx.quadraticCurveTo(-w*.25,-h*.87,0,-h*.87);ctx.quadraticCurveTo(w*.26,-h*.87,w*.31,-h*.78);ctx.lineTo(w*.38,-h*.57);ctx.quadraticCurveTo(0,-h*.49,-w*.37,-h*.57);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(255,255,255,.32)';ctx.lineWidth=Math.max(.6,w*.012);ctx.beginPath();ctx.moveTo(-w*.27,-h*.79);ctx.quadraticCurveTo(0,-h*.83,w*.24,-h*.77);ctx.stroke();
    ctx.fillStyle=shade(color,-34);ctx.fillRect(-w*.41,-h*.29,w*.82,h*.09);ctx.fillStyle='rgba(238,222,204,.65)';ctx.fillRect(-w*.35,-h*.12,w*.7,h*.025);
    for(let s of [-1,1]){ctx.fillStyle=player?'#ff4944':'#f46c55';ctx.shadowColor='#ff3f3c';ctx.shadowBlur=player?11:6;ctx.beginPath();ctx.roundRect(s<0?-w*.43:w*.31,-h*.37,w*.12,h*.11,w*.025);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='rgba(255,208,184,.8)';ctx.fillRect(s<0?-w*.4:w*.34,-h*.34,w*.06,h*.025);}
    if(player){ctx.fillStyle='rgba(241,213,181,.74)';ctx.fillRect(-w*.018,-h*.83,w*.036,h*.37);ctx.fillStyle='#ded1bb';ctx.fillRect(-w*.13,-h*.24,w*.26,h*.075);ctx.fillStyle='#38313a';ctx.font=`${Math.max(4,w*.065)}px sans-serif`;ctx.textAlign='center';ctx.fillText('箱根',0,-h*.185);}else{ctx.fillStyle='#e3d3bd';ctx.fillRect(-w*.12,-h*.22,w*.24,h*.055);}
    ctx.restore();
  }
  function shade(hex,amount){let n=parseInt(hex.slice(1),16),r=Math.max(0,Math.min(255,(n>>16)+amount)),g=Math.max(0,Math.min(255,((n>>8)&255)+amount)),b=Math.max(0,Math.min(255,(n&255)+amount));return `rgb(${r},${g},${b})`;}
  function project(obj){let t=Math.max(0,Math.min(1,1-obj.z/1500));return{x:center(t)+obj.x*roadWidth(t)*.84,y:H*.36+(H*.64)*t,t,scale:.1+t*1.35};}
  function drawObj(o){const p=project(o);if(p.t<.01)return;let s=p.scale;if(o.type==='car')drawCar(p.x,p.y+2,Math.max(7,42*s),Math.max(12,76*s),o.color,false);else if(o.type==='omamori'){let bob=Math.sin(performance.now()*.004+o.phase)*4*s;ctx.save();ctx.translate(p.x,p.y-25*s+bob);ctx.shadowColor='#ffd38e';ctx.shadowBlur=15*s;ctx.fillStyle='#e87d61';ctx.beginPath();ctx.roundRect(-8*s,-12*s,16*s,24*s,5*s);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='#f9d8a6';ctx.font=`bold ${11*s}px sans-serif`;ctx.textAlign='center';ctx.fillText('守',0,4*s);ctx.strokeStyle='#ffdfb4';ctx.beginPath();ctx.moveTo(0,-12*s);ctx.lineTo(0,-20*s);ctx.stroke();ctx.restore();}else{ctx.fillStyle='#ffab6d';ctx.beginPath();ctx.moveTo(p.x,p.y-20*s);ctx.lineTo(p.x-9*s,p.y);ctx.lineTo(p.x+9*s,p.y);ctx.closePath();ctx.fill();ctx.fillStyle='#f5e1c4';ctx.fillRect(p.x-5*s,p.y-7*s,10*s,2*s);}}
  function drawPlayer(){let x=center(.97)+playerX*roadWidth(.97)*.84,y=H*.925,w=Math.min(W*.18,150),h=w*.77;if(shake>0){x+=rand(-shake,shake);y+=rand(-shake*.5,shake*.5);}if(nitroOn&&nitro>0){let flare=ctx.createRadialGradient(x,y-h*.15,2,x,y-h*.15,w);flare.addColorStop(0,'rgba(255,70,53,.42)');flare.addColorStop(1,'rgba(255,70,53,0)');ctx.fillStyle=flare;ctx.fillRect(x-w,y-h*.9,w*2,h);}drawCar(x,y,w,h,'#bd493f',true);if(nitroOn&&nitro>0){ctx.fillStyle='#ffcd8b';ctx.shadowColor='#ff745b';ctx.shadowBlur=22;ctx.beginPath();ctx.moveTo(x-w*.18,y);ctx.lineTo(x-w*.1,y+rand(12,28));ctx.lineTo(x,y);ctx.lineTo(x+w*.1,y+rand(12,28));ctx.lineTo(x+w*.18,y);ctx.fill();ctx.shadowBlur=0;}}
  function render(now=0){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);if(shake>0)ctx.translate(rand(-shake,shake),rand(-shake,shake));sky();terrain();road();roadside();objects.sort((a,b)=>b.z-a.z);for(const o of objects)drawObj(o);drawPlayer();if(nitroOn&&nitro>0){let g=ctx.createLinearGradient(0,0,W,0);g.addColorStop(0,'rgba(255,92,70,.15)');g.addColorStop(.14,'transparent');g.addColorStop(.86,'transparent');g.addColorStop(1,'rgba(255,92,70,.15)');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}if(flash>0){ctx.fillStyle=`rgba(255,227,208,${flash})`;ctx.fillRect(0,0,W,H);}ctx.setTransform(dpr,0,0,dpr,0,0);}
  function addTraffic(){let z=1200+rand(0,260),type=Math.random()<.14?'omamori':'car',x=lane[Math.floor(Math.random()*3)];if(type==='omamori')objects.push({z,x,type,phase:rand(0,6)});else objects.push({z,x,type,color:['#d4c6a9','#5a7384','#a98b72','#4c505c'][Math.floor(Math.random()*4)]});}
  function update(dt){
    if(!running||paused||ended)return;
    const left=keys.ArrowLeft||keys.KeyA||keys.touchLeft,right=keys.ArrowRight||keys.KeyD||keys.touchRight;
    steer=(right?1:0)-(left?1:0);playerX+=steer*dt*(1.8+speed/180);playerX=Math.max(-1.12,Math.min(1.12,playerX));
    const boosting=(keys.Space||keys.touchNitro)&&nitro>0;nitroOn=!!boosting;
    let target=boosting?226:174;speed+=(target-speed)*Math.min(1,dt*1.3);
    if(boosting)nitro=Math.max(0,nitro-dt*20);else nitro=Math.min(100,nitro+dt*4.3);
    let meters=speed/3.6*dt;distance+=meters;roadPhase+=dt*(.24+speed/600);score+=Math.round(meters*2.7*(boosting?1.35:1));
    spawnTimer-=dt;if(spawnTimer<=0){addTraffic();spawnTimer=rand(.72,1.22);}
    for(let i=objects.length-1;i>=0;i--){let o=objects[i];o.z-=speed/3.6*dt*1.1;
      if(o.z<70&&o.z>0&&Math.abs(playerX-o.x)<.36){if(o.type==='omamori'){score+=1200;nitro=Math.min(100,nitro+32);flash=.15;showToast('OMAMORI + 1,200');comboCount++;comboTimer=2.5;objects.splice(i,1);continue;}else{speed=Math.max(48,speed*.62);score=Math.max(0,score-250);shake=7;flash=.24;showToast('CARE LEFT!');objects.splice(i,1);continue;}}
      if(o.z< -40)objects.splice(i,1);
    }
    if(Math.abs(playerX)>.92){speed=Math.max(90,speed-dt*33);if(Math.random()<dt*2)showToast('WATCH THE EDGE');}else speed+=(174-speed)*dt*.09;
    if(comboTimer>0)comboTimer-=dt;else comboCount=0;
    if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('#toast').classList.remove('show');}
    shake=Math.max(0,shake-dt*20);flash=Math.max(0,flash-dt*.42);updateHud();if(distance>=finishKm*1000){distance=finishKm*1000;finishRun();}
  }
  function updateHud(){$('#distance').textContent=(distance/1000).toFixed(1);$('#speed').textContent=String(Math.round(speed)).padStart(3,'0');$('#score').textContent=String(score).padStart(6,'0');$('#nitroFill').style.width=nitro+'%';$('#routeProgress').style.width=Math.min(100,distance/(finishKm*1000)*100)+'%';$('#gear').textContent=speed>195?'05':speed>150?'04':speed>105?'03':'02';$('#combo').classList.toggle('active',comboTimer>0);$('#combo').innerHTML=`NICE LINE <b>× ${Math.max(1,comboCount)}</b>`;const minutes=48+Math.floor(distance/600);$('#clock').textContent=`${String(23+Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;}
  function showToast(text){$('#toast').textContent=text;$('#toast').classList.add('show');toastTimer=1.2;}
  function startGame(){distance=0;score=0;speed=0;nitro=100;playerX=0;objects=[];spawnTimer=.25;ended=false;paused=false;running=true;$('#intro').classList.add('hidden');$('#hud').classList.add('visible');$('#pausePanel').classList.remove('open');$('#resultPanel').classList.remove('open');shell.classList.add('playing');last=performance.now();audioStart();}
  function finishRun(){running=false;ended=true;nitroOn=false;$('#finalScore').textContent=String(score).padStart(6,'0');$('#resultPanel').classList.add('open');}
  function pauseGame(){if(!running||ended)return;paused=!paused;$('#pausePanel').classList.toggle('open',paused);if(!paused)last=performance.now();}
  function loop(now){let dt=Math.min(.04,(now-last)/1000||0);last=now;if(running&&!paused)update(dt);render(now);requestAnimationFrame(loop);}
  $('#startButton').addEventListener('click',startGame);$('#retryButton').addEventListener('click',startGame);$('#resumeButton').addEventListener('click',pauseGame);
  $('#soundButton').addEventListener('click',()=>{soundOn=!soundOn;$('#soundIcon').textContent=soundOn?'♫':'♪';$('#soundButton').style.opacity=soundOn?'1':'.65';if(soundOn)audioStart();else audioStop();});
  document.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();keys[e.code]=true;if(e.code==='Escape')pauseGame();});document.addEventListener('keyup',e=>{keys[e.code]=false;});
  const touch=document.createElement('div');touch.className='touch-controls';touch.innerHTML='<button data-key="touchLeft" aria-label="Steer left">‹</button><button data-key="touchNitro" class="touch-nitro" aria-label="Nitro">N₂O</button><button data-key="touchRight" aria-label="Steer right">›</button>';shell.appendChild(touch);
  touch.querySelectorAll('button').forEach(button=>{const key=button.dataset.key,on=e=>{e.preventDefault();keys[key]=true;button.classList.add('pressed');},off=e=>{e.preventDefault();keys[key]=false;button.classList.remove('pressed');};button.addEventListener('pointerdown',on);['pointerup','pointercancel','pointerleave'].forEach(type=>button.addEventListener(type,off));});
  canvas.addEventListener('pointerdown',e=>{if(!running||paused)return;const x=e.clientX/W;if(x<.3)keys.touchLeft=true;else if(x>.7)keys.touchRight=true;});canvas.addEventListener('pointerup',()=>{keys.touchLeft=false;keys.touchRight=false;});canvas.addEventListener('pointercancel',()=>{keys.touchLeft=false;keys.touchRight=false;});
  let audioCtx,engineOsc,engineGain;function audioStart(){if(!soundOn)return;try{audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();if(!engineOsc){engineOsc=audioCtx.createOscillator();engineGain=audioCtx.createGain();engineOsc.type='sawtooth';engineOsc.frequency.value=55;engineGain.gain.value=0;engineOsc.connect(engineGain);engineGain.connect(audioCtx.destination);engineOsc.start();}engineGain.gain.setTargetAtTime(.035,audioCtx.currentTime,.25);}catch(_){}}
  function audioStop(){if(engineGain&&audioCtx)engineGain.gain.setTargetAtTime(0,audioCtx.currentTime,.1);}setInterval(()=>{if(engineOsc&&audioCtx){engineOsc.frequency.setTargetAtTime(48+speed*.28+(nitroOn?15:0),audioCtx.currentTime,.1);if(soundOn&&running&&!paused)engineGain.gain.setTargetAtTime(.025+(speed/230)*.035,audioCtx.currentTime,.15);else if(engineGain)engineGain.gain.setTargetAtTime(0,audioCtx.currentTime,.15);}},100);
  requestAnimationFrame(loop);
})();
