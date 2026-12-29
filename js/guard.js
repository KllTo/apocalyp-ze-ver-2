// Keeps the game alive when the graphics card is not up to it. Every start notes which detail level it is trying, how far it got and how long
// each step took. If the browser loses the card, the page restarts by itself lower down instead of staying white.
const LV=['Safe','Low','Medium','High','Ultra'];
const Guard={key:'apocalypze.gfx2',r:{},on:true,gpu:'',step:'',done:false,t0:0,
 q:l=>Math.max(0,l-1),
 save(){if(!this.on)return;this.r.t=Date.now();try{localStorage.setItem(this.key,JSON.stringify(this.r))}catch(e){}},
 read(){try{const r=JSON.parse(localStorage.getItem(this.key)||'{}');if(r&&typeof r==='object'&&!Array.isArray(r))this.r=r}catch(e){}return this.r},
 // where to go from a level that failed. Medium and Low share their programs, so if nothing has ever held, go straight to Safe, which has its own
 below(l){return this.r.ok>=0?Math.max(0,l-1):l>2?2:0},
 // guess: level from the card's name. wish: level the player picked, or -1
 begin(gpu,guess,wish){this.gpu=gpu;const r=this.read(),old=Date.now()-(r.t||0)>12096e5;if(r.gpu!==gpu||old)this.r={gpu,cap:4};const s=this.r;if(!(s.cap>=0&&s.cap<=4))s.cap=4;let l=wish>=0?wish:s.best>=0?s.best:guess;
  if(s.st==='lost'&&s.pass){s.shut=0}
  else if(s.st==='lost'){s.cap=Math.min(s.cap,this.below(s.lv));s.falls=(s.falls||0)+1;s.shut=0}
  // two starts in a row that never got to the end: the tab itself was going down
  else if(s.st==='boot'){s.shut=(s.shut||0)+1;if(s.shut>=2){s.cap=Math.min(s.cap,this.below(s.lv));s.shut=0}}else s.shut=0;
  l=Math.max(0,Math.min(l,s.cap));this.fell=s.st==='lost'&&!s.pass?s.lv:-1;s.pass=0;s.st='boot';s.lv=l;s.at='start';this.save();return l},
 at(w){this.step=w;this.t0=performance.now();if(this.r.st==='boot'){this.r.at=w;this.save()}},
 // one step on the card: do it, wait until the card has finished it, and only then go on. So a failure is always blamed on the right step
 async run(R,w,f){if(R.lost)return;this.at(w);const v=await f();if(!this.on){await nextTick();return v}if(!R.sync())for(let i=0;i<80&&!R.lost;i++)await new Promise(r=>setTimeout(r,50));(this.log=this.log||[]).push([w,Math.round(performance.now()-this.t0)]);await nextTick();return v},
 trying(l){this.done=false;this.r.st='boot';this.r.lv=l;this.save()},
 // the player asked for this level: let them have it, and fall back if it does not hold
 allow(l){this.r.cap=Math.max(this.r.cap,l);this.trying(l)},
 good(l,best){this.done=true;const r=this.r;r.st='ok';r.lv=l;r.shut=0;r.falls=0;r.safe=0;r.hist=[];r.ok=Math.max(l,r.ok>=0?r.ok:0);if(best)r.best=l;this.save()},
 // a level that had been running well gets one more go: the card may have dropped out for another reason, such as a driver update
 lost(l){const r=this.r;r.pass=this.done&&Date.now()-(r.last||0)>12e5?1:0;r.last=Date.now();r.st='lost';r.lv=l;r.at=this.step;r.hist=(r.hist||[]).slice(-5);r.hist.push(LV[l]+': '+this.step+', '+((performance.now()-this.t0)/1000).toFixed(1)+' s');this.save()},
 screen(t,btn){for(const i of['load','menu','hud','touch','shop','pause','res'])$(i).hidden=true;$('c').style.visibility='hidden';$('fail').hidden=false;$('failt').textContent=t;$('failb').textContent=btn||'Restart now';$('failb').onclick=()=>location.reload();try{document.exitPointerLock&&document.exitPointerLock()}catch(e){}},
 help(){return'Check that graphics acceleration is on (Chrome: Settings, System), update the graphics driver, close other games, then restart the browser.'},
 // the card is gone: tell the player, wait for the browser to get it back, start again lower
 fall(l,back,online){if(!this.on)return;if(this.falling)return;this.falling=true;this.lost(l);const r=this.r,n=(r.falls||0)+1;if(l===0)r.safe=(r.safe||0)+1;if(r.safe>=2||n>7){this.screen('The graphics card stopped even with the simplest picture. '+this.help()+' Report: '+this.gpu.slice(0,70)+' | '+r.hist.join(' | '),'Try again');r.falls=0;r.safe=0;r.hist=[];r.cap=0;this.save();return}
  this.save();this.screen('The browser lost the graphics card at '+LV[l]+' detail. '+(r.pass||l===0?'Restarting':'Restarting at '+LV[this.below(l)])+(online?'. You go straight back into the match.':'. Your XP is saved.'));this.go=()=>{clearTimeout(this.tm);back()};this.tm=setTimeout(this.go,3500)},
 // no 3D at all: either switched off for good, or Chrome is holding it back for a while after a crash
 none(msg){const r=this.read(),rec=r.st==='lost'&&Date.now()-(r.t||0)<6e5;if(!rec){this.screen('This game needs WebGL 2, which this browser or device has turned off. '+this.help()+(msg?' ('+msg+')':''),'Try again');return}
  const t0=Date.now();const say=()=>{const s=Math.max(0,150-Math.round((Date.now()-t0)/1000));this.screen(s>0?'The browser is keeping 3D switched off for a moment after the graphics card dropped out. The game starts by itself as soon as it is back (up to '+s+' s). If the browser shows a bar at the top, press Reload there.':'3D did not come back by itself. Close this tab, open the game again, or restart the browser. '+this.help(),'Try now')};say();const iv=setInterval(()=>{const g=document.createElement('canvas').getContext('webgl2');if(g&&!g.isContextLost()){clearInterval(iv);const x=g.getExtension('WEBGL_lose_context');x&&x.loseContext();location.reload();return}say();if(Date.now()-t0>155000)clearInterval(iv)},3000)}};
