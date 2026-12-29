// AI squad mates. Each one is a full player object: same guns, skills, gadgets, ladders, upgrades and damage as a person.
// Only the hands are different: think() fills the command object that keyboard and mouse fill for you.
// They live on the host. Everybody else sees them as ordinary team mates.
const SQN=['Vega','Brick','Moss','Tully'],SQD=['medic','rigger','trooper','deadeye'],SQMAX=4;
const NOP=()=>{},SILENT=new Proxy({},{get:()=>NOP});
const n2=(t,s)=>Math.sin(t*1.7+s)*.6+Math.sin(t*3.1+s*2.3)*.4;
class Ally extends Me{
 constructor(G,i,perk){super(G);this.key='bot'+i;this.bi=i;this.slot=4+i;this.bot=true;this.ready=true;this.perk=perk;this.name=SQN[i]||'Mate';this.view=3;this.tpV=1;this.light=i<2;this.seed=i*2.7+1;this.ctx={scrip:0,stats:G.newStats(),shake:0,drops:0,ui:SILENT};
  this.I={mx:0,mz:0,dx:0,dy:0,slot:-1,wheel:0};this.T=null;this.seeT=i*.05;this.post=null;this.anchor=null;this.burst=0;this.pauseT=0;this.semiT=0;this.stT=0;this.sx=0;this.sz=0;this.jig=0;this.jx=0;this.far=0;this.shopT=0;this.react=0;this.wpT=0;this.weldT=0;this.lost=0;this.nx=[0,0]}
 // good company, but the match is yours to win: they hit softer than you do, and softer still against bosses
 dmgMul(w){return super.dmgMul(w)*.66}
 dealt(z,d,w,part,wm,dist,dir,o){super.dealt(z,z.D.boss?d*.72:d,w,part,wm,dist,dir,o)}
 // the eyes and the barrel of somebody without a camera
 aim(sp){const y=this.yaw+(sp?(Math.random()+Math.random()-1)*sp*1.5:0),p=this.pitch+(sp?(Math.random()+Math.random()-1)*sp*1.5:0),c=Math.cos(p);return{o:this.eyePos(),d:[Math.sin(y)*c,Math.sin(p),Math.cos(y)*c]}}
 muzzle(){const m=this.barrel();if(Math.abs(m[0]-this.x)+Math.abs(m[2]-this.z)<1.8&&Math.abs(m[1]-this.y-1.2)<1.1)return m.slice();const s=Math.sin(this.yaw),c=Math.cos(this.yaw);return[this.x+s*.6-c*.16,this.y+this.eyeH-.18,this.z+c*.6+s*.16]}
 update(dt,rdt){const G=this.G;G.as(this,()=>{this.think(dt);this.cam.yaw=this.yaw;this.cam.pitch=this.pitch;this.cam.pos=this.eyePos();super.update(dt,rdt,this.I);this.eyeH=damp(this.eyeH,this.down?.55:lerp(EYE,.95,this.cr),18,rdt);if(!isFinite(this.x+this.y+this.z)||this.y<-6)this.beside(G.lead(this)||G.real)});if(this.down&&!this.wd&&this.alive)G.ui.feed(this.name+' is down. Hold E beside them.',1);if(!this.alive&&this.wa)G.ui.feed(this.name+' died. Back when the wave ends.',1);this.wd=this.down;this.wa=this.alive}
 // drop in next to somebody
 beside(p){const W=this.G.world,a=this.seed+Math.random()*2,x=p.x-Math.sin(p.yaw+a*.4)*2.2,z=p.z-Math.cos(p.yaw+a*.4)*2.2,c=W.nearCell(W.clear(p.x,p.z,x,z,W.h(p.x,p.z))?x:p.x,W.clear(p.x,p.z,x,z,W.h(p.x,p.z))?z:p.z);if(c<0)return;this.place(W.OX+(c%W.NX+.5)*W.CS,W.H[c]+.02,W.OZ+(Math.floor(c/W.NX)+.5)*W.CS,p.yaw);this.post=this.anchor=null;this.stT=0;this.lost=0}
 // ------------------------------------------------------------ what to shoot
 look(dt){const G=this.G,W=G.world;if((this.seeT-=dt)>0&&this.T&&!this.T.dead&&!this.T.hidden)return;this.seeT=.16+Math.random()*.08;const L=[],e=this.eyePos();for(const z of G.zeds.values()){if(z.dead||z.hidden)continue;const d=Math.hypot(z.x-this.x,z.z-this.z);if(d>46||z.cloak>.6&&d>7)continue;L.push([d-(z.D.tier>1?2.5:0)-(z.tgt===this?3:0)-(z.tgt&&z.tgt.down?5:0)-(z===this.T?2:0)-(z.D.id==='banshee'||z.D.id==='scorch'||z.D.id==='gutbag'?2:0),z,d])}L.sort((a,b)=>a[0]-b[0]);let T=null;for(let i=0;i<Math.min(5,L.length);i++){const z=L[i][1];if(W.los(e[0],e[1],e[2],z.hc[0],z.hc[1],z.hc[2])||W.los(e[0],e[1],e[2],z.x,z.mid(.55),z.z)){T=z;break}}
  this.near=L.length?L[0][2]:99;this.nearZ=L.length?L[0][1]:null;let n=0,cl=0;for(const q of L){if(q[2]<8)n++;if(q[2]<3.2)cl++}this.crowd=n;this.close=cl;if(T!==this.T){this.T=T;this.react=T?rand(.16,.42):0;this.head=Math.random()<.26;this.burst=rand(.4,.9)}this.sees=!!T}
 // ------------------------------------------------------------ which gun
 pick(I){const G=this.G,T=this.T,cur=this.W;if(this.down)return;const d=T?Math.hypot(T.x-this.x,T.z-this.z):9;const good=i=>{const id=this.slots[i];if(!id)return false;const w=WEP[id];if(w.k==='proj'&&w.pk!==1&&T){if(d<6.5)return false;for(const p of G.players.values())if(p.alive&&Math.hypot(p.x-T.x,p.z-T.z)<(w.rad||4)+.8)return false}if((w.k==='melee'||w.k==='saw')&&this.hold>=0)return false;if((w.k==='flame')&&d>13)return false;return true};
  const order=this.perk==='reaper'?[2,3,1]:(d>18&&WEP[this.slots[3]]&&WEP[this.slots[3]].k==='hit'&&!WEP[this.slots[3]].pel?[3,2,1]:[2,3,1]);for(const i of order)if(good(i)){if(i!==this.cur&&!this.rel)I.slot=i;return}if(this.cur!==1)I.slot=1}
 // ------------------------------------------------------------ everything, once a frame
 think(dt){const G=this.G,W=G.world,I=this.I;for(const k in I)I[k]=typeof I[k]==='number'?0:false;I.slot=-1;if(!this.alive||G.phase===6)return;const S=this.S;
  // they look after their own ammunition
  if(this.W.mag&&S&&S.res<this.magMax(this.w))S.res=Math.max(S.res,Math.round(this.resMax(this.w)*.5));if(this.gren<1&&(this.grT=(this.grT||0)+dt)>38){this.grT=0;this.gren=1}
  this.look(dt);if((this.wpT-=dt)<=0){this.wpT=.5;this.pick(I)}
  const T=this.T,w=this.W,melee=w.k==='melee'||w.k==='saw',lead=G.lead(this);let gx=0,gz=0,go=0,fast=false,face=null;
  const to=(x,z,key,stop=.35)=>{const dx=x-this.x,dz=z-this.z,d=Math.hypot(dx,dz);if(d<stop)return true;if(d<9&&W.clear(this.x,this.z,x,z,W.h(this.x,this.z))){gx=dx/d;gz=dz/d}else{const f=key.key!==undefined?W.field(key.key,x,z,G.time):W.field(key,x,z,G.time,1.2);if(W.next(f,this.x,this.z,this.nx,3)){const a=this.nx[0]-this.x,b=this.nx[1]-this.z,l=Math.hypot(a,b)||1;gx=a/l;gz=b/l}else{gx=dx/d;gz=dz/d}}go=1;if(d>7)fast=true;return false};
  // ---- 1. somebody is down: the nearest one goes
  let D=null;if(!this.down){let bd=26;for(const p of G.players.values())if(p!==this&&p.alive&&p.down){const d=Math.hypot(p.x-this.x,p.z-this.z);if(d<bd&&G.helper(p)===this){bd=d;D=p}}}
  const ord=G.order,wantH=D?(D.hold>=0?D.hold:-1):ord?ord.hold:lead?lead.hold:this.hold;let busy=false;
  if(this.down){}
  else if(wantH!==undefined&&wantH>=0&&this.hold!==wantH&&W.st[W.holds[wantH].id]<2)busy=this.climbTo(W.holds[wantH],to,(x,z)=>{gx=x;gz=z;go=1});
  else if(this.hold>=0&&this.hold!==wantH)this.climbOff(W.holds[this.hold],D||(ord||lead||this),(x,z)=>{gx=x;gz=z;go=1});
  else if(D){if(Math.hypot(D.x-this.x,D.z-this.z)>1.5)to(D.x,D.z,D);else{I.use=true;I.crouch=this.close<1;busy=true}if(go)fast=true}
  else if(this.hold>=0){const h=W.holds[this.hold],q=[[1,1],[-1,-1],[1,-1],[-1,1]][this.bi],x=(h.b[0]+h.b[2])/2+q[0]*((h.b[2]-h.b[0])/2-.95),z=(h.b[1]+h.b[3])/2+q[1]*((h.b[3]-h.b[1])/2-.95),dx=x-this.x,dz=z-this.z,d=Math.hypot(dx,dz);if(d>.4){gx=dx/d;gz=dz/d;go=.55}
   // welding is one mate's job
   if(G.holdHp(h)<.8&&G.welder(h)===this&&(this.weldT+=dt)>.3){this.weldT=0;G.weld(h.id,W.K[h.id].hp*.016);G.fx.sparks(this.x+Math.sin(this.yaw)*.5,this.y+.1,this.z+Math.cos(this.yaw)*.5,0,.8,0,4,[.7,.85,1.2])}}
  else{
   // ---- 2. a hurt friend close by
   let P=null;if(this.syr>=1&&this.act!=='heal'){let bh=this.perk==='medic'?.72:.42;for(const p of G.players.values())if(p!==this&&p.alive&&!p.down){const d=Math.hypot(p.x-this.x,p.z-this.z);if(d<(this.perk==='medic'?11:4)&&p.hp/p.maxHp<bh&&Math.abs(p.y-this.y)<1){bh=p.hp/p.maxHp;P=p}}}
   if(P&&this.near>2.6){const d=Math.hypot(P.x-this.x,P.z-this.z);if(d>2.1)to(P.x,P.z,P);face=[P.x,P.y+1.1,P.z];if(d<2.5&&Math.abs(angD(this.yaw,Math.atan2(P.x-this.x,P.z-this.z)))<.5)I.healP=true}
   // ---- 3. blades go to work, but not far from the squad
   else if(melee&&T&&Math.hypot(T.x-(lead||this).x,T.z-(lead||this).z)<11){const d=Math.hypot(T.x-this.x,T.z-this.z);if(d>w.reach*.78+T.D.r)to(T.x,T.z,'botm'+this.bi,.1);else if(d<T.D.r+.5){gx=-(T.x-this.x)/d;gz=-(T.z-this.z)/d;go=.6}}
   // ---- 4. keep the formation
   else this.form(lead,ord,to)}
  // ---- keep off: things that bite, burn or are about to land
  if(!busy&&!this.down&&this.hold<0){let ax=0,az=0;const push=(x,z,r,k)=>{const dx=this.x-x,dz=this.z-z,d=Math.hypot(dx,dz)||.01;if(d<r){const f=(r-d)/r*k;ax+=dx/d*f;az+=dz/d*f}};for(const m of G.fx.marks)if(Math.abs(m.y-this.y)<1.6)push(m.x,m.z,m.r+1.0,5);for(const z of G.fx.zones)if((z.kind==='acid'||z.kind==='fire'&&z.own===-1)&&Math.abs(z.y-this.y)<1)push(z.x,z.z,z.r+.6,3);if(!melee)for(const z of G.zeds.values()){if(z.dead||z.hidden)continue;push(z.x,z.z,z.D.tier>1?5.6:2.9,z.D.tier>1?2.2:1.8)}for(const p of G.players.values())if(p!==this&&p.alive&&p.hold<0)push(p.x,p.z,.95,.9);const l=Math.hypot(ax,az);if(l>.12){const k=Math.min(1,l);let x=gx*go*(1-k*.8)+ax/l*k,z=gz*go*(1-k*.8)+az/l*k;const q=Math.hypot(x,z);if(q>.05){x/=q;z/=q;
    // backing into a wall is no way out: slide along it
    if(!W.walk(this.x+x*.8,this.z+z*.8,this.y,.6)){const s=(this.bi&1)?1:-1;for(const a of[.8*s,-.8*s,1.5*s,-1.5*s]){const c=Math.cos(a),n=Math.sin(a),u=x*c-z*n,v=x*n+z*c;if(W.walk(this.x+u*.9,this.z+v*.9,this.y,.6)){x=u;z=v;break}}}
    gx=x;gz=z;go=Math.max(go,Math.min(1,.45+l));fast=fast&&k<.5;if(l>2.2&&this.dashCd<=0&&Math.random()<dt*3)I.dashP=true}}}
  // ---- stuck? wiggle, jump, and as a last resort turn up beside the squad while nobody looks
  if(go>.3){this.stT+=dt;if(this.stT>1.4){const m=Math.hypot(this.x-this.sx,this.z-this.sz);this.sx=this.x;this.sz=this.z;this.stT=0;if(m<.45&&!this.climb){this.jig=.55;this.jx=Math.random()<.5?1:-1;I.jumpP=true;this.lost+=1.4;this.post=null}else this.lost=Math.max(0,this.lost-1.4)}}else{this.stT=0;this.sx=this.x;this.sz=this.z}
  if(this.jig>0){this.jig-=dt;const x=gx;gx=gx*.4-gz*this.jx;gz=gz*.4+x*this.jx}
  if(lead&&!ord&&!this.down){const d=Math.hypot(lead.x-this.x,lead.z-this.z);this.far=d>30?this.far+dt:0;if((this.far>5||this.lost>7)&&!G.watched(this)){this.far=this.lost=0;this.beside(lead)}}
  // something breakable in the way
  if(go>.3&&!(T&&this.near<6)){const b=Math.max(W.inway(this.x+gx*.7,this.z+gz*.7),W.inway(this.x+gx*1.2,this.z+gz*1.2));if(b>=0&&!W.K[b].h){face=[this.x+gx*2,this.y+1.1,this.z+gz*2];this.smash=.25}}
  // ---- hands: aim and fire
  this.shootAt(I,T,face,dt,go,gx,gz,busy);
  // ---- legs: from the world into my own left and right
  if(go){const c=Math.cos(this.yaw),s=Math.sin(this.yaw),k=Math.min(1,go);I.mx=(-gx*c+gz*s)*k;I.mz=(gx*s+gz*c)*k;I.sprint=fast&&(!T||this.near>7)&&I.mz>.5}
  // ---- the rest of the kit
  if(this.hp<this.maxHp*(this.perk==='medic'?.6:.5)&&this.syr>=1&&!this.down&&(this.near>2||this.hp<this.maxHp*.3))I.healP=true;
  if(this.gad>=100&&this.gadT<=0&&(this.crowd>=5||G.boss&&!G.boss.dead&&T))I.gadP=true;
  if(this.gren>0&&T&&!this.down&&this.act!=='thr'&&this.crowd>=5&&this.hold<0||this.gren>1&&T&&this.crowd>=4){const d=Math.hypot(T.x-this.x,T.z-this.z);if(d>6.5&&d<15&&Math.random()<dt*.5){let ok=true;if(PERKS[this.perk].gren==='frag'||PERKS[this.perk].gren==='molotov')for(const p of G.players.values())if(p.alive&&Math.hypot(p.x-T.x,p.z-T.z)<5.4)ok=false;if(ok)I.grenP=true}}
  if(G.phase===3&&this.shopT>0&&(this.shopT-=dt)<=0)G.botShop(this)}
 // ------------------------------------------------------------ where to stand
 form(lead,ord,to){const G=this.G,W=G.world,p=ord||lead;if(!p)return;const near=Math.hypot(p.x-this.x,p.z-this.z);const A=this.anchor;if(!A||!this.post||Math.hypot(p.x-A[0],p.z-A[1])>(near>7?1.2:2.4)){this.anchor=[p.x,p.z];const yw=p.yaw||0,o=[[2.5,.3],[-2.5,.3],[1.5,-2.4],[-1.5,-2.4]][this.bi],y=W.h(p.x,p.z);this.post=[p.x,p.z];for(const k of[1,.65,-1,-.65]){const x=p.x+Math.cos(yw)*o[0]*k+Math.sin(yw)*o[1],z=p.z-Math.sin(yw)*o[0]*k+Math.cos(yw)*o[1];if(y>-50&&W.clear(p.x,p.z,x,z,y)){this.post=[x,z];break}}}
  const d=Math.hypot(this.post[0]-this.x,this.post[1]-this.z);if(this.T&&near<8&&d<4.5&&this.near<14)return;if(near>11)to(p.x,p.z,ord?'order':p);else to(this.post[0],this.post[1],'post'+this.bi,.7)}
 climbTo(h,to,push){let L=null,bd=1e9;for(const l of h.l){const d=Math.hypot(l[0]+l[2]*.8-this.x,l[1]+l[3]*.8-this.z)+(this.G.climbers(h,l,this)*2.5);if(d<bd){bd=d;L=l}}if(!L)return false;const bx=L[0]+L[2]*.62,bz=L[1]+L[3]*.62,o=(this.x-L[0])*L[2]+(this.z-L[1])*L[3],a=(this.z-L[1])*L[2]-(this.x-L[0])*L[3];if(this.climb||!this.ground&&this.y>.6||o>-.2&&o<.95&&Math.abs(a)<.34||this.y>h.y-.6){const c=clamp(a*2.5,-.9,.9);push(-L[2]+c*L[3],-L[3]-c*L[2]);return true}if(to(bx,bz,'lad'+h.i+'_'+h.l.indexOf(L),.22)){push(-L[2],-L[3])}return false}
 climbOff(h,p,push){let L=h.l[0],bd=1e9;for(const l of h.l){const d=Math.hypot(l[0]-p.x,l[1]-p.z);if(d<bd){bd=d;L=l}}const o=(this.x-L[0])*L[2]+(this.z-L[1])*L[3],a=(this.z-L[1])*L[2]-(this.x-L[0])*L[3];if(Math.abs(a)>.3&&o<-.3){const x=L[0]-L[2]*.9-this.x,z=L[1]-L[3]*.9-this.z,l=Math.hypot(x,z)||1;if(l>.3){push(x/l,z/l);return}}push(L[2]-clamp(a,-.5,.5)*-L[3],L[3]-clamp(a,-.5,.5)*L[2])}
 // ------------------------------------------------------------ aim and trigger
 shootAt(I,T,face,dt,go,gx,gz,busy){const G=this.G,W=G.world,w=this.W,S=this.S,melee=w.k==='melee'||w.k==='saw',e=this.eyePos();let yw=this.yaw,pt=0,on=false,k=9;
  // healing rounds: a friend first, if nothing is on top of us
  let P=null;if(w.healShot&&!T||w.healShot&&this.near>5){let b=.66;for(const p of G.players.values())if(p!==this&&p.alive&&!p.down&&p.hp/p.maxHp<b){const d=Math.hypot(p.x-this.x,p.z-this.z);if(d<24&&W.los(e[0],e[1],e[2],p.x,p.y+1.1,p.z)){b=p.hp/p.maxHp;P=p}}}
  if(P){const dx=P.x-e[0],dz=P.z-e[2],d=Math.hypot(dx,dz);yw=Math.atan2(dx,dz);pt=Math.atan2(P.y+1.05-e[1],d);on=Math.abs(angD(this.yaw,yw))*d<.3&&Math.abs(pt-this.pitch)*d<.4;I.ads=d>6}
  else if(face){yw=Math.atan2(face[0]-e[0],face[2]-e[2]);pt=Math.atan2(face[1]-e[1],Math.hypot(face[0]-e[0],face[2]-e[2]));on=this.smash>0&&Math.abs(angD(this.yaw,yw))<.25;if(this.smash>0)this.smash-=dt}
  else if(T){const q=T.core();let dx=q[0]-e[0],dz=q[2]-e[2],d=Math.hypot(dx,dz)||.01,hy=q[1];if(this.head&&!melee&&!w.pel&&w.k==='hit'&&d<24){dx=T.hc[0]-e[0];dz=T.hc[2]-e[2];hy=T.hc[1]}if(w.k==='proj'){const t=d/w.vel;dx+=(T.vx||0)*t;dz+=(T.vz||0)*t;hy=T.y+T.g.top*(w.pk===2?.62:.35)+4.5*t*t-(w.pk===2?.4:1.5)*t}const er=(.016+.018*Math.min(1,this.spd/5))*(melee?.3:1)*(1+Math.min(1,d/30)*.4);yw=Math.atan2(dx,dz)+n2(G.time,this.seed)*er;pt=Math.atan2(hy-e[1],d)+n2(G.time,this.seed+9)*er*.8;k=11;this.react-=dt;
   const rg=w.k==='flame'?w.reach*.92+T.D.r:w.k==='arc'?w.reach:w.k==='beam'?w.reach:melee?w.reach*.95+T.D.r:w.pel?14:w.k==='proj'?34:w.zoom>2?70:42;on=this.react<=0&&d<rg&&Math.abs(angD(this.yaw,yw))*d<Math.max(.42,T.D.r*1.25)&&Math.abs(pt-this.pitch)*d<.8;I.ads=!melee&&d>9&&w.k==='hit';if(melee&&w.block&&T.atk&&d<3.2&&T.at<.45&&this.fireT>.1)I.ads=true;if(d<1.7&&!melee&&this.act!=='mel'&&(this.rel||!S||S.mag<1)&&Math.random()<dt*5)I.meleeP=true}
  else if(go){yw=Math.atan2(gx,gz);k=6}else{yw=this.yaw+Math.sin(G.time*.4+this.seed*3)*dt*.8;k=4}
  this.yaw+=clamp(angD(this.yaw,yw)*(1-Math.exp(-k*dt)),-8*dt,8*dt);this.pitch+=clamp((pt-this.pitch)*(1-Math.exp(-k*dt)),-6*dt,6*dt);
  if(busy&&I.use&&this.near>3.5&&!T)on=false;
  if(on){if(w.auto||w.k==='saw'||w.loop){if(this.pauseT>0)this.pauseT-=dt;else{I.fire=true;if((this.burst-=dt)<=0&&T&&this.near>9&&!w.loop){this.burst=rand(.30,.70);this.pauseT=rand(.18,.42)}}}else if((this.semiT-=dt)<=0){I.fire=I.fireP=true;this.semiT=60/w.rpm*rand(1.10,1.45)}}
  if(w.mag&&S&&(S.mag<1||!T&&S.mag<this.magMax(w.id)*.6))I.reloadP=true}
}
Object.assign(Game.prototype,{
 // run a piece of the rules as if somebody else sat at this computer. Their money, statistics and screen are theirs
 as(m,f){const o=this.me;if(o===m)return f();const out=p=>{const c=p.ctx||(p.ctx={ui:this.ui});c.scrip=this.scrip;c.stats=this.stats;c.shake=this.fx.shake;c.drops=this.R.drops;c.pod=this.nearPod;c.hold=this.nearHold},inn=p=>{const c=p.ctx;this.me=p;this.ui=p.bot?SILENT:this.ui_;this.scrip=c.scrip;this.stats=c.stats;this.fx.shake=c.shake;this.R.drops=c.drops;this.nearPod=c.pod;this.nearHold=c.hold;Snd.at=p.bot?p:null};if(!this.ui_)this.ui_=this.ui;out(o);if(!m.ctx)m.ctx={scrip:this.scrip,stats:this.stats,shake:0,drops:0};inn(m);try{return f()}finally{out(m);inn(o)}},
 hurt(m,d,src,o){if(m===this.me)this.hurtMe(d,src,o);else this.as(m,()=>this.hurtMe(d,src,o))},
 mine(s){for(const m of this.own)if(m.slot===s)return m;return null},
 // how strong the squad is: a mate made of code counts for less than a person
 pN(){let n=0;for(const p of this.players.values())n+=p.bot?.8:1;return Math.max(1,n)},
 lead(b){let r=null,bd=1e9;for(const p of this.players.values())if(!p.bot&&p.alive&&!p.down){const d=Math.hypot(p.x-b.x,p.z-b.z)*(p===b.ld?.75:1);if(d<bd){bd=d;r=p}}if(!r)for(const p of this.players.values())if(!p.bot&&p.alive){r=p;break}b.ld=r;return r},
 helper(p){let r=null,bd=1e9;for(const b of this.bots)if(b.alive&&!b.down&&b!==p){const d=Math.hypot(b.x-p.x,b.z-p.z)+(b.perk==='medic'?-3:0);if(d<bd){bd=d;r=b}}return r},
 welder(h){for(const b of this.bots)if(b.alive&&!b.down&&b.hold===h.i&&b.perk==='rigger')return b;for(const b of this.bots)if(b.alive&&!b.down&&b.hold===h.i)return b;return null},
 climbers(h,l,me){let n=0;for(const b of this.bots)if(b!==me&&b.alive&&b.hold!==h.i&&Math.hypot(b.x-l[0],b.z-l[1])<1.6)n++;return n},
 // can a person see this spot?
 watched(b){for(const p of this.players.values())if(!p.bot&&p.alive){const d=Math.hypot(p.x-b.x,p.z-b.z);if(d<26&&this.world.los(p.x,p.y+1.5,p.z,b.x,b.y+1.2,b.z))return true}return false},
 // ---- who comes along
 squadList(){const s=this.opt.squad;return(Array.isArray(s)?s:SQD).slice(0,SQMAX).map(k=>PERKS[k]?k:null)},
 humans(){let n=0;for(const p of this.players.values())if(!p.bot)n++;return n},
 // alone you may take four. With friends the team is filled up to four in all
 squadRoom(){const h=this.humans();return h>1||this.net.online?Math.max(0,4-h):SQMAX},
 fitSquad(){if(!this.isHost||this.mode!=='play'||this.phase<1||this.phase>4)return;const L=this.useSquad?this.squadList().map((k,i)=>[k,i]).filter(v=>v[0]).slice(0,this.squadRoom()):[];for(const b of this.bots.slice())if(!L.some(v=>v[1]===b.bi)){this.ui.feed(b.name+' makes room for a player');this.dropBot(b)}for(const[k,i]of L)if(!this.bots.some(b=>b.bi===i))this.addBot(i,k)},
 addBot(i,perk,from){const b=new Ally(this,i,perk),P=PERKS[perk],l=clamp(this.level(this.save_.perk).l,3,MAXLV),old=this.players.get(b.key);b.reset(perk,from&&from.lvl||l,P.sk.map(t=>irand(t.length)));b.ctx.scrip=Math.round(300*this.diff.sc)+(this.wave>1?this.wave*320:0);this.players.set(b.key,b);if(from){for(const k of['x','y','z','yaw','hp','alive','down'])b[k]=from[k];b.bleed=20;b.hp=clamp(b.hp,b.down?0:1,b.maxHp);if(WEP[from.w]&&WEP[from.w].slot===2){b.slots[2]=from.w;b.give(from.w);b.w=from.w;b.cur=2}}else b.beside(this.real);b.wd=b.down;b.wa=b.alive;this.bots.push(b);this.own=[this.real,...this.bots];Cast.want('op_'+perk,true);return b},
 dropBot(b){const i=this.bots.indexOf(b);if(i>=0)this.bots.splice(i,1);this.own=[this.real,...this.bots];if(this.players.get(b.key)===b)this.dropMate(b.key)},
 clearBots(){for(const b of this.bots.slice())this.dropBot(b);for(const[k,p]of[...this.players])if(p.bot)this.dropMate(k);this.order=null},
 // the pod, seen by somebody with a plan: a better gun of the own class first, then its path
 botShop(b){if(this.phase!==3||!b.alive)return;this.as(b,()=>{this.fillAll();const own=b.slots.filter(Boolean),best=Math.max(0,...own.filter(k=>WEP[k].p===b.perk).map(k=>WEP[k].cost||0));const L=SHOP.filter(k=>WEP[k].p===b.perk&&!own.includes(k)&&WEP[k].cost>best).sort((x,y)=>WEP[y].cost-WEP[x].cost);for(const k of L)if(this.scrip>=this.price(k)){if(b.slots[2]&&b.slots[3]){const a=(WEP[b.slots[2]].cost||0)<(WEP[b.slots[3]].cost||0)?2:3;b.cur=a;b.w=b.slots[a]}this.buy(k);if(b.slots[3]&&(WEP[b.slots[3]].cost||0)>(WEP[b.slots[2]].cost||0))[b.slots[2],b.slots[3]]=[b.slots[3],b.slots[2]];b.cur=2;b.w=b.slots[2];break}
   const E={trooper:1+b.bi%4,pyro:1,deadeye:2,rigger:3,medic:4,reaper:[1,2,3,4][(b.bi+this.wave)%4],slinger:3}[b.perk];for(const id of[b.slots[2]])if(id)for(let i=0;i<4;i++){const l=b.lv[id]||0;if(l<4&&this.scrip>=this.forgePrice(id,l))this.forge(id,l,[1+(b.bi&1),E,1+(b.bi>>1&1),1][l]);else break}this.fillAll()})},
 squadPhase(p){if(p===3){this.fitSquad();for(const b of this.bots){b.shopT=rand(2.5,8);if(!b.alive||b.down)this.as(b,()=>{const was=b.alive;b.alive=true;b.down=false;b.hp=was?b.maxHp*.5:b.maxHp;b.ar=Math.max(b.ar,b.baseAr*.5);b.swap(b.slots[2]?2:1)});if(!b.wa)b.beside(this.real.alive?this.real:this.lead(b)||this.real);b.wd=b.down;b.wa=true;b.gren=Math.min(b.maxGren,b.gren+1)}}},
 // money for everybody's kills, the way the other players get it
 squadPay(D,rk,slot,part,kind){for(const b of this.bots){const me=b.slot===slot;b.ctx.scrip+=Math.round(D.scrip*rk*this.diff.sc*(me?1:.45));if(me){if(b.mod('killAr'))b.ar=Math.min(b.maxAr,b.ar+b.mod('killAr'));if(b.mod('killHp')&&kind==='cut')b.hp=Math.min(b.maxHp,b.hp+b.mod('killHp'))}}},
 // H: stay here, or come along
 squadOrder(){let any=false;for(const p of this.players.values())if(p.bot)any=true;const m=this.real;if(!any){this.ui.toast('No AI squad in this match. Switch it on before you start.',2);return}const go=this.order||this.ordN;this.ev(go?['sq',0]:['sq',1,+m.x.toFixed(1),+m.y.toFixed(1),+m.z.toFixed(1),+m.yaw.toFixed(2),m.hold])},
 squadEv(a,from){const p=this.bySlot(from),n=p===this.real?'You':p?p.name:'Somebody';this.ordN=a[1]?1:0;if(this.isHost)this.order=a[1]?{x:clamp(+a[2]||0,-60,60),y:+a[3]||0,z:clamp(+a[4]||0,-55,55),yaw:+a[5]||0,hold:Number.isInteger(a[6])&&a[6]>=0&&a[6]<this.world.holds.length?a[6]:-1}:null;for(const b of this.bots){b.post=b.anchor=null}Snd.play('beep',{v:.7});this.ui.toast(a[1]?'Squad: hold this spot':'Squad: with me',1.8);if(n!=='You')this.ui.feed(n+(a[1]?' told the squad to hold':' called the squad back'))},
 // ---- the network: the host sends its mates along, everybody else shows them
 packBots(){return this.bots.map(b=>[b.bi,b.name,this.net.state(b,true),b.kills|0,b.sk('',0),b.sk('',1)])},
 readBots(L,o){const seen=new Set();for(const q of Array.isArray(L)?L.slice(0,SQMAX):[]){if(!Array.isArray(q)||!(q[0]>=0&&q[0]<SQMAX)||typeof q[2]!=='string')continue;const k='bot'+q[0];seen.add(k);let m=this.players.get(k);if(m instanceof Ally)continue;const r=this.net.unstate(q[2]);if(!m){m=this.addMate(k,String(q[1]).slice(0,16));m.bot=true;m.bi=q[0];m.slot=4+q[0];m.x=r.s.x;m.y=r.s.y;m.z=r.s.z}m.clk=o.clk;m.skn=Skin.pair([q[4],q[5]]);m.kills=q[3]|0;m.ready=true;const wd=m.down,wa=m.alive;m.push(r.t,r.s);if(m.down&&!wd&&m.alive)this.ui.feed(m.name+' is down. Hold E beside them.',1);if(!m.alive&&wa)this.ui.feed(m.name+' died. Back when the wave ends.',1)}for(const[k,p]of[...this.players])if(p.bot&&!seen.has(k)&&!(p instanceof Ally))this.dropMate(k)},
 // the host is gone and I take over: the mates carry on from where they stand
 adoptBots(){for(const[k,p]of[...this.players])if(p.bot&&!(p instanceof Ally)){this.players.delete(k);this.addBot(p.bi,p.perk,p)}this.order=null;this.ordN=0;if(this.bots.length)this.useSquad=true},
 releaseBots(){for(const b of this.bots.slice())this.dropBot(b);this.order=null}
});
