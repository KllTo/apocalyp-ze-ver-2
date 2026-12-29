// The plant takes part: walls and cover that can be smashed open, three traps, and the small things that drip, hiss and spark.
// The host decides what breaks and when a trap fires; every client shows it. Stages: 0 whole, 1 battered, 2 open.
const BKR={// the strongholds only give way to the dead
 hold:{n:'Stronghold',m:'dMetal',c:34,du:[.4,.38,.35],s:'brkmetal',h:'metalhit',r:{}},
// name, debris model, how many pieces, dust, break sound, hit sound, how it takes each kind of damage
 brick:{n:'Bricked-up doorway',m:'dBrick',c:26,du:[.42,.36,.32],s:'brkwall',h:'hitstone',r:{blast:3.2,cut:1.5,fire:.05,shock:.1,cold:1.3,bio:.5,ram:12}},
 barrier:{n:'Concrete barrier',m:'dConc',c:18,du:[.5,.49,.46],s:'brkwall',h:'hitstone',r:{blast:3.2,cut:1.3,fire:.05,shock:.1,cold:1.3,bio:.5,ram:12}},
 dry:{n:'Plasterboard wall',m:'dPlast',c:20,du:[.62,.61,.57],s:'brkdry',h:'hitstone',r:{blast:4,cut:1.8,fire:.5,shock:.2,ram:9}},
 boards:{n:'Boarded-up door',m:'dWood',c:20,du:[.3,.25,.19],s:'brkwood',h:'hitwood',r:{blast:4,cut:2,fire:1.6,shock:.4,ram:9}},
 crate:{n:'Wooden crate',m:'dWood',c:16,du:[.3,.25,.19],s:'brkwood',h:'hitwood',r:{blast:4,cut:2,fire:1.6,shock:.4,ram:9}},
 shutter:{n:'Roller shutter',m:'dMetal',c:18,du:[.34,.32,.29],s:'brkmetal',h:'metalhit',r:{blast:3,cut:1.2,fire:.25,shock:.2,ram:12}},
 glass:{n:'Window',m:'dGlass',c:26,du:[.5,.56,.55],s:'brkglass',h:'hitstone',r:{blast:9,cut:4,ram:9}},
 bags:{n:'Sandbags',m:'dConc',c:6,du:[.46,.39,.29],s:'brkdry',h:'flesh1',r:{blast:3.4,cut:1.4,fire:.3,shock:.1,ram:9}},
 table:{n:'Table',m:'dMetal',c:9,du:[.4,.4,.38],s:'brkmetal',h:'metalhit',r:{blast:4,cut:2,fire:.3,shock:.2,ram:9}}};
const TRAP={train:{n:'Call the freight train',c:250,cd:55,T:11,w:'Freight train coming through'},water:{n:'Electrify the pools',c:200,cd:45,T:7.5,w:'The pools are live'},steam:{n:'Blow the relief valves',c:150,cd:40,T:6.5,w:'Steam release'}};
// the train's lane and the pools, as built
const LANE={z:-43.8,w:1.62,y:-.72,v:27,wait:3.7,L:80,cars:[['loco',6.7,0],['wagon',20.1,0],['tankw',33.2,0],['wagon',46.3,3.1416],['tankw',59.4,0],['wagon',72.5,0]]},POOL=[[40,-25,50,-11],[40,-6,50,8]],STEAM=[-30.2,-29.4,-23.2,-15.4],JET=[[-29.6,.62,-28.02],[-29.6,.62,-23.22],[-29.6,.62,-18.42]];
const wet=(x,y,z)=>y<-.25&&x>POOL[0][0]&&x<POOL[0][2]&&(z>POOL[0][1]&&z<POOL[0][3]||z>POOL[1][1]&&z<POOL[1][3]);
Object.assign(Game.prototype,{
 plantInit(){const K=this.world.K;this.bHp=new Float32Array(K.length);this.kh=new Map();this.khT=0;this.traps=(this.W.traps||[]).map((t,i)=>({...t,i}));this.trap={};for(const k in TRAP)this.trap[k]={k,on:0,cd:0,slot:0,dir:1,t:0,tk:0};this.emT=0;this.look_=-1;this.plantReset()},
 plantReset(){const K=this.world.K;for(let i=0;i<K.length;i++){this.bHp[i]=K[i].hp;this.world.stage(i,0);this.R.stage(i,0)}for(const h of this.world.holds)h.k0=1;this.kh.clear();for(const k in this.trap){const T=this.trap[k];T.on=T.cd=T.t=0;Snd.loop('tr'+k,'steam',0)}this.R.pvsOff=0},
 // ---------------------------------------------------------------- breaking
 // a shot, a swing or a blast by the local player reached a breakable thing
 hitBreak(id,d,t,x,y,z,dx=0,dz=0,q=0){const W=this.world;if(id<0||W.st[id]===2)return;const K=W.K[id],B=BKR[K.k];if(K.h)return;d*=B.r[t]??1;if(d<=0)return;if(!q&&x!==undefined){Snd.play(B.h,{x,y,z,v:.6,gap:.05});const fx=this.fx;for(let i=fx.cnt(2+Math.min(4,d*.03));i-->0;)fx.add(x-dx*.05,y,z-dz*.05,-dx*rand(.4,1.6)+rand(-.6,.6),rand(-.2,1),-dz*rand(.4,1.6)+rand(-.6,.6),rand(.4,1),rand(.06,.16),.5,B.du[0],B.du[1],B.du[2],.5,1+irand(2),0,1,.3,2.2);if(Math.random()<d*.012)fx.chunk(B.m,x-dx*.06,y,z-dz*.06,-dx*rand(1,3)+rand(-1,1),rand(.5,2.5),-dz*rand(1,3)+rand(-1,1),rand(.35,.6),{dry:2})}
  if(this.isHost)this.hurtBreak(id,d,this.me.slot,dx,dz);else{this.bHp[id]=Math.max(1,this.bHp[id]-d);const k=this.kh.get(id);if(k){k[0]+=d}else this.kh.set(id,[d,dx,dz])}},
 // host: wear it down, announce the stages
 hurtBreak(id,d,slot,dx=0,dz=0){const W=this.world,K=W.K[id];if(!K||W.st[id]===2)return;this.bHp[id]-=d;const h=this.bHp[id],s=h<=0?2:h<K.hp*.55?1:0;if(s>W.st[id])this.ev(['ks',id,s,Math.round(dx*10),Math.round(dz*10),slot])},
 setBreak(id,s,dx=0,dz=0,show=true){const W=this.world,K=W.K[id];if(!K||s<=W.st[id])return;W.stage(id,s);this.R.stage(id,s);this.bHp[id]=s===2?0:Math.min(this.bHp[id],K.hp*.55);if(show)this.breakFx(id,s,dx,dz);if(K.h&&s===2&&show)this.holdDown(id)},
 breakFx(id,s,dx,dz){const K=this.world.K[id],B=BKR[K.k],fx=this.fx,lo=K.lo,hi=K.hi,cx=(lo[0]+hi[0])/2,cy=(lo[1]+hi[1])/2,cz=(lo[2]+hi[2])/2,E=this.R.eye,d=Math.hypot(cx-E[0],cz-E[2]);if(d>46)return;const at=()=>[rand(lo[0],hi[0]),rand(lo[1],hi[1]),rand(lo[2],hi[2])];Snd.play(B.s,{x:cx,y:cy,z:cz,v:s===2?1.15:.7,far:55,prio:1,r:s===2?1:1.25});const n=s===2?B.c:B.c*.3,V=Math.sqrt((hi[0]-lo[0])*(hi[2]-lo[2])+.3);
  for(let i=fx.cnt(n);i-->0;){const p=at(),a=Math.random()<.68?1:-.7;fx.chunk(B.m,p[0],p[1],p[2],dx*rand(1,4.6)*a+rand(-1.6,1.6),rand(.2,3.4),dz*rand(1,4.6)*a+rand(-1.6,1.6),rand(.55,1.35),{dry:2})}
  for(let i=fx.cnt(s===2?22:7);i-->0;){const p=at();fx.add(p[0],p[1],p[2],dx*rand(0,2.2)+rand(-1,1),rand(-.2,1.1),dz*rand(0,2.2)+rand(-1,1),rand(.9,2.6),rand(.25,.55)*(.7+V*.4),.65,B.du[0],B.du[1],B.du[2],K.k==='glass'?.10:.5,1+irand(2),0,.9,.12,1.6)}
  if(K.k==='glass')for(let i=fx.cnt(26);i-->0;){const p=at();fx.add(p[0],p[1],p[2],dx*rand(1,4)+rand(-1,1),rand(0,2),dz*rand(1,4)+rand(-1,1),rand(.5,.9),rand(.006,.016),0,.8,1,1,.8,15,.2,1,9,.4)}
  if(s===2&&d<16)fx.shake=Math.max(fx.shake,(K.k==='brick'||K.k==='barrier'||K.k==='shutter'?.6:.25)*(1-d/16))},
 // blasts wear down everything in reach (host)
 blastBreaks(x,y,z,r,d,t,slot){const K=this.world.K;for(let i=0;i<K.length;i++){if(this.world.st[i]===2||K[i].h)continue;const k=K[i],ex=x-clamp(x,k.lo[0],k.hi[0]),ey=y-clamp(y,k.lo[1],k.hi[1]),ez=z-clamp(z,k.lo[2],k.hi[2]),l=Math.hypot(ex,ey,ez);if(l>r*.8)continue;const cx=(k.lo[0]+k.hi[0])/2-x,cz=(k.lo[2]+k.hi[2])/2-z,q=Math.hypot(cx,cz)||1;this.hurtBreak(i,d*(BKR[k.k].r[t]??1)*(1-.6*l/r),slot,cx/q,cz/q)}},
 plantEv(a,from,H){switch(a[0]){
  case'ks':if(H)this.setBreak(a[1]|0,clamp(a[2]|0,0,2),(+a[3]||0)/10,(+a[4]||0)/10);if(H&&a[2]===2&&a[5]===this.me.slot){const k=this.world.K[a[1]];if(k&&(k.k==='brick'||k.k==='shutter'||k.k==='boards'||k.k==='dry'))this.ui.toast('New way through',1.4)}return;
  case'kh':if(this.isHost&&Array.isArray(a[1]))for(const h of a[1])this.hurtBreak(h[0]|0,clamp(+h[1]||0,0,6000),from,(+h[2]||0)/10,(+h[3]||0)/10);return;
  case'tq':if(this.isHost){const T=this.trap[a[1]];if(!T)return;if(T.cd>0||T.on>0||this.phase<1||this.phase>4)this.ev(['tn',a[1],from,Math.ceil(T.on>0?T.on+TRAP[a[1]].cd:T.cd)]);else this.ev(['to',a[1],from,Math.random()<.5?1:-1])}return;
  case'tn':if(H&&a[2]===this.me.slot&&this.trap[a[1]]){const T=this.trap[a[1]];if(T.on<=0)T.cd=Math.max(T.cd,a[3]);this.ui.toast('Not ready yet',1)}return;
  case'to':{const T=this.trap[a[1]],D=TRAP[a[1]];if(!H||!T)return;T.on=D.T;T.t=0;T.tk=0;T.cd=D.cd;T.slot=a[2]|0;T.dir=a[3]<0?-1:1;T.horn=0;if(T.slot===this.me.slot){this.scrip=Math.max(0,this.scrip-D.c)}for(const s of this.traps)if(s.k===a[1])Snd.play('switch',{x:s.x,y:s.y,z:s.z,v:1});this.ui.feed(D.w,1)}return}},
 // ---------------------------------------------------------------- traps
 stepPlant(dt){const m=this.me,fx=this.fx,W=this.world;
  if(!this.isHost&&this.kh.size&&(this.khT-=dt)<=0){this.khT=.12;const L=[...this.kh].map(([i,k])=>[i,Math.round(k[0]),Math.round(k[1]*10),Math.round(k[2]*10)]);this.kh.clear();for(let i=0;i<L.length;i+=16)this.net.send(['kh',L.slice(i,i+16)])}
  for(const k in this.trap){const T=this.trap[k];if(T.on>0){T.t+=dt;T.on-=dt;this['trap_'+k](T,dt);if(T.on<=0){T.on=0;Snd.loop('tr'+k,'steam',0)}}else if(T.cd>0)T.cd-=dt}
  for(const z of this.zeds.values())if(!z.dead&&wet(z.x,z.y,z.z))z.slowT_=Math.max(z.slowT_||0,.06);
  if(m.alive&&wet(m.x,m.y,m.z)){m.wade=.2;const v=Math.hypot(m.vx,m.vz);if(v>.8&&Math.random()<dt*9*fx.k)fx.add(m.x+rand(-.3,.3),-.32,m.z+rand(-.3,.3),rand(-.6,.6),rand(.6,1.7),rand(-.6,.6),rand(.25,.5),rand(.02,.05),0,.4,.6,.58,.5,15,0,1,8,.4)}else if(m.wade>0)m.wade-=dt},
 trainX(T){return T.dir*(-58+(T.t-LANE.wait)*LANE.v)},
 trap_train(T,dt){const m=this.me,fx=this.fx,f=this.trainX(T),D=T.dir;if(!T.horn){T.horn=1;Snd.play('horn',{x:D*-30,y:2,z:LANE.z,v:1.4,far:160,prio:1})}if(T.horn===1&&T.t>LANE.wait-1.1){T.horn=2;Snd.play('horn',{x:D*-34,y:2,z:LANE.z,v:1.7,far:160,prio:1,r:.94})}
  const near=clamp(m.x,Math.min(f,f-D*LANE.L),Math.max(f,f-D*LANE.L)),go=T.t>LANE.wait-.6;const d=Math.hypot(near-m.x,LANE.z-m.z);Snd.loop('trtrain','train',go?1.7:.25,go?near:D*-40,0,LANE.z);if(go)fx.shake=Math.max(fx.shake,.42*clamp(1-d/26,0,1));if(T.t<LANE.wait)return;
  const hit=(x,z,r)=>Math.abs(z-LANE.z)<LANE.w+r*.6&&(D>0?x<f+.4&&x>f-LANE.L:x>f-.4&&x<f+LANE.L);
  if(this.isHost)for(const z of this.zeds.values())if(!z.dead&&z.y<.2&&hit(z.x,z.z,z.D.r)&&(z.trT||0)<this.time){z.trT=this.time+.45;this.hurtZed(z,z.D.boss?900:1e5,'blast','torso',T.slot,{dx:D,dz:rand(-.4,.4),stum:4})}
  if(this.isHost)for(const b of this.barrels)if(b.on&&b.y<.2&&hit(b.x,b.z,.3))this.ev(['bb',b.i]);
  for(const m of this.own)if(m.alive&&m.y<.15&&hit(m.x,m.z,m.r)&&!(m.trT>this.time)){m.trT=this.time+.7;this.hurt(m,95,null,{pierce:1,knock:0});m.vx=D*9;m.vz=(m.z>LANE.z?1:-1)*8;m.vy=4.5;m.ground=false}
  if(Math.random()<dt*22*fx.k){const x=f-D*rand(0,LANE.L);if(x>-34&&x<46)fx.sparks(x,LANE.y+.1,LANE.z+(Math.random()<.5?-.75:.75),-D,.5,0,3)}if(Math.random()<dt*14*fx.k&&f>-34&&f<46)fx.add(f-D*4.6,3.4,LANE.z+.4,-D*2,1.4,0,rand(1,2),.4,.9,.07,.07,.07,.5,1+irand(2),0,.6,-.3,1)},
 trap_water(T,dt){const m=this.me,fx=this.fx,R=this.R,cl=clamp(m.z,-25,8);Snd.loop('trwater','arc',.9,45,-.3,cl>-11&&cl<-6?(cl<-8.5?-11:-6):cl);const go=(T.tk-=dt)<=0;if(go)T.tk=.3;
  for(const p of POOL){const cx=(p[0]+p[2])/2,cz=(p[1]+p[3])/2;if(Math.hypot(cx-R.eye[0],cz-R.eye[2])>34)continue;R.light(cx+rand(-3,3),.2,cz+rand(-4,4),13,2.2*rand(.4,1.2),4.4*rand(.4,1.2),8*rand(.4,1.2),1);for(let i=fx.cnt(dt*70);i-->0;){const x=rand(p[0],p[2]),z=rand(p[1],p[3]),a=rand(6.28),l=rand(.8,3);const x2=clamp(x+Math.cos(a)*l,p[0],p[2]),z2=clamp(z+Math.sin(a)*l,p[1],p[3]),h=rand(.1,.8);fx.bolt(x,-.25,z,(x+x2)/2,h,(z+z2)/2,[.5,.8,1.25],.09,.10);fx.bolt((x+x2)/2,h,(z+z2)/2,x2,-.25,z2,[.5,.8,1.25],.09,.10)}for(let i=fx.cnt(dt*26);i-->0;)fx.sparks(rand(p[0],p[2]),-.2,rand(p[1],p[3]),0,1,0,3,[.5,.8,1])}
  if(!go)return;if(this.isHost)for(const z of this.zeds.values())if(!z.dead&&wet(z.x,z.y,z.z)){this.hurtZed(z,(70+z.max*.03)*(z.D.weak.shock||1)*(z.D.res.shock??1),'shock','torso',T.slot,{stum:2.4,dx:rand(-1,1),dz:rand(-1,1)})}
  for(const z of this.zeds.values())if(!z.dead&&wet(z.x,z.y,z.z)){fx.bolt(z.x,-.3,z.z,z.x+rand(-.3,.3),z.y+z.g.top*rand(.4,1),z.z+rand(-.3,.3),[.5,.8,1.25],.12,.12)}for(const m of this.own)if(m.alive&&wet(m.x,m.y,m.z)){this.hurt(m,9*this.diff.d,null,{soft:1});if(m===this.me)fx.shake=Math.max(fx.shake,.3)}},
 trap_steam(T,dt){const m=this.me,fx=this.fx;Snd.loop('trsteam','steam',1.1,-28,1,clamp(m.z,-28,-18));const near=Math.hypot(this.R.eye[0]+27,this.R.eye[2]+22)<34,k=Math.min(1,T.on/1.2);if(near)for(const j of JET)for(let i=fx.cnt(dt*46*k);i-->0;){const s=rand(5,10);fx.add(j[0],j[1]+rand(-.06,.06),j[2],s,rand(-.4,1.8),rand(-1.6,1.6),rand(.7,1.5),rand(.14,.26),1.35,.62,.62,.62,.34,1+irand(2),0,.9,-.5,1.7)}
  if((T.tk-=dt)>0)return;T.tk=.3;const inn=(x,z,y)=>x>STEAM[0]&&x<STEAM[2]&&z>STEAM[1]&&z<STEAM[3]&&y<1.5;if(this.isHost)for(const z of this.zeds.values())if(!z.dead&&inn(z.x,z.z,z.y)){z.slowT_=.5;this.hurtZed(z,(46+z.max*.022)*(z.D.res.fire??1),'fire','torso',T.slot,{stum:1.2,dx:1,dz:0,dot:1})}for(const m of this.own)if(m.alive&&inn(m.x,m.z,m.y))this.hurt(m,7*this.diff.d,null,{soft:1,fire:1})},
 // what E does here, and what the thing in front of you is
 plantHint(I){const m=this.me,W=this.world;for(const s of this.traps)if(Math.hypot(s.x+s.nx*.4-m.x,s.z+s.nz*.4-m.z)<1.35&&Math.abs(m.y)<1){const T=this.trap[s.k],D=TRAP[s.k];if(T.on>0)return D.w;if(T.cd>0)return D.n+': ready in '+Math.ceil(T.cd)+' s';if(I.useP){if(this.scrip<D.c)Snd.play('deny',{v:.7});else{if(this.isHost)this.plantEv(['tq',s.k],m.slot,true);else this.net.send(['tq',s.k])}}return'Press <b>E</b>: '+D.n.toLowerCase()+' <small>'+D.c+' scrip</small>'}
  if((this.lkT=(this.lkT||0)-this.rdt)<=0){this.lkT=.12;const e=m.eyePos(),a=m.cam,cp=Math.cos(a.pitch);this.look_=W.ray(e[0],e[1],e[2],Math.sin(a.yaw)*cp,Math.sin(a.pitch),Math.cos(a.yaw)*cp,2.7)?W.hit.b:-1}
  const b=this.look_;if(b>=0&&W.st[b]<2&&!W.K[b].h){const K=W.K[b],k=clamp(this.bHp[b]/K.hp,0,1);return`<span class="bk">${BKR[K.k].n}<i><u style="width:${Math.round(k*100)}%"></u></i><small>Shoot it, blast it or bash it with <b>F</b></small></span>`}return''},
 // ---------------------------------------------------------------- drawing and small life
 drawPlant(rdt,E){const R=this.R,fx=this.fx;for(const s of this.traps){if(Math.hypot(s.x-E[0],s.z-E[2])>26||!R.sees(s.x+s.nx*.6,s.z+s.nz*.6))continue;const T=this.trap[s.k],c=T.on>0?[3,.5,.1]:T.cd>0?[1.1,.12,.08]:[.35,2.6,1.1],k=T.on>0?.6+.4*Math.sin(this.rt*18):1;R.sprite(s.l[0],s.l[1],s.l[2],.05,0,0,0,0,c[0]*k,c[1]*k,c[2]*k,1,0,1,0,0);R.sprite(s.l[0],s.l[1],s.l[2],.22,0,0,0,0,c[0]*k,c[1]*k,c[2]*k,.25,0,1,0,0)}
  const T=this.trap.train;if(T.on>0){const D=T.dir,f=this.trainX(T);
   // both signals flash while it is on the way
   for(const x of[-33.4,45.4]){const on=Math.sin(this.rt*14+(x>0?3:0))>0?1:.15;R.sprite(x,3.2,-39.45,.5,0,0,0,0,3*on,.3*on,.15*on,.6,0,1,0,0);R.light(x,3.1,-39.4,11,7*on,.8*on,.4*on)}
   if(T.t>LANE.wait-1.4&&E[2]<-24){R.light(f+D*5,1.6,LANE.z,22,15,12.5,9,1);R.flash(f+D*.5,1.6,LANE.z,D,-.05,0,.9,16,14,11);if(f>-44&&f<56)for(const q of[-.62,.62]){R.sprite(f+D*.3,1.5,LANE.z+q,.34,0,0,0,0,4,3.6,2.9,1,0,1,0,0);R.sprite(f+D*.6,1.5,LANE.z+q,1.5,0,0,0,0,1.5,1.3,1,.20,0,1,0,0)}}
   if(E[2]<-20)for(const[id,o,y]of LANE.cars){const x=f-D*o;if(x<-49||x>61||!R.visible(x,1.2,LANE.z,7.6))continue;const a=R.alloc(id,0,4);if(a<0)break;R3.ypr(this._tw||(this._tw=new Float64Array(9)),D*1.5708+y,0,0);wepXfProp(R.bd,a,7,this._tw,[x,LANE.y,LANE.z],1)}}
  // steam, drips and bad wiring close to the camera
  if((this.emT-=rdt)<=0){this.emT=.05;for(const e of this.W.emit||[]){const dx=e[1]-E[0],dz=e[3]-E[2],d=dx*dx+dz*dz;if(d>330||!R.sees(e[1],e[3]))continue;const r=Math.random();
    if(e[0]==='steam'){if(r<.55*fx.k)fx.add(e[1],e[2],e[3],e[4]*rand(.8,1.6)+rand(-.12,.12),e[5]*rand(.7,1.5)+rand(-.05,.1),e[6]*rand(.8,1.6)+rand(-.12,.12),rand(1.3,2.6),.07,.42,.5,.5,.5,.16,1+irand(2),0,.9,-.12,.7)}
    else if(e[0]==='drip'){if(r<.045){fx.add(e[1]+rand(-.04,.04),e[2],e[3]+rand(-.04,.04),0,-.4,0,1.6,.007,0,.5,.6,.6,.7,15,0,1,9.5,0,1);if(d<90)Snd.play('drip',{x:e[1],y:0,z:e[3],v:.4,far:12,gap:.3,dl:Math.sqrt(2*Math.max(0,e[2])/9.5)})}}
    else if(r<.012){fx.sparks(e[1],e[2],e[3],0,-.6,0,16,[.7,.85,1]);R.light&&fx.flash(e[1],e[2]-.2,e[3],6,3,4,7,.12);Snd.play('spk',{x:e[1],y:e[2],z:e[3],v:.5,far:22,gap:.4})}}}},
 // stages in the snapshot, so that late joiners and lost packets end up with the same plant
 packBreaks(b){const S=this.world.st,n=S.length;b.u8(n);for(let i=0;i<n;i+=4)b.u8(S[i]|(S[i+1]||0)<<2|(S[i+2]||0)<<4|(S[i+3]||0)<<6)},
 readBreaks(r,ok){const n=r.ru8(),L=[];for(let i=0;i<n;i+=4)L.push(r.ru8());if(!ok||n!==this.world.st.length)return;for(let i=0;i<n;i++){const s=L[i>>2]>>((i&3)*2)&3;if(this.world.K[i].h&&s<this.world.st[i]&&this.phase!==2&&this.phase!==4)this.fixHold(i,false);else if(s>this.world.st[i])this.setBreak(i,s,0,0,false)}}
});
