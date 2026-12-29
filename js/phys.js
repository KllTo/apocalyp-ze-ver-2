// Weight and impact: how bodies answer to being shot, shoved and thrown off their feet, and how a gun kicks in the hand.
// Springs and impulses on top of the authored poses. Where a body ends up is decided by the host; the rest is for the eye
// and runs on every computer by itself, so it costs the network nothing.
// flinch channels: 0 chest pitch, 1 chest roll, 2 chest twist, 3 head pitch, 4 head roll, 5 hips x, 6 hips z, 7 arm L, 8 arm R, 9 knees
const FLK=[150,150,130,210,210,110,110,95,95,120],FLC=[14,14,13,17,17,15,15,11,11,14],FLM=[.75,.6,.8,.95,.7,.20,.20,1.1,1.1,.42];
// how heavy they are: by tier, then by size
const MASS=[1,1.75,5.2,16],KNCAP=[5.6,4.2,1.6,.45],KDTHR=[330,640,2600,1e9],KTYPE={ball:1,blast:1.25,cut:1,cold:.9,bio:.6,shock:.35,fire:.28};
const NOSET=new Set();
Object.assign(Zed.prototype,{
 mass(){return MASS[this.D.tier]*Math.pow(this.sk,2.2)*(this.arm>0?1.35:1)},
 // ---- a hit that shows: P is the power of the blow, (dx,dz) where it goes, (x,y,z) where it landed
 flinch(P,dx,dz,part,x,y,z){if(this.dead||this.frz>.6)return;const F=this.fl||(this.fl=new Float32Array(20)),q=clamp(P/120,.10,2.4)/Math.pow(this.mass(),.62),yw=this.ow?0:this.yaw,s=Math.sin(yw),c=Math.cos(yw),l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;const f=dx*s+dz*c,r=dx*c-dz*s,H=this.g.hip,T=this.g.top;
  let h=.8,lx=0,lz=0;if(x!==undefined&&!this.ow){h=clamp((y-this.y-H)/Math.max(.2,T-H),-.6,1.15);const a=x-this.x,b=z-this.z;lx=clamp((a*c-b*s)/this.D.r,-1,1);lz=clamp((a*s+b*c)/this.D.r,-1,1)}
  const V=10;F[V]+=f*q*8.6*Math.max(.25,h);F[V+1]-=r*q*7*Math.max(.25,h);F[V+2]+=(lz*r-lx*f)*q*9.5;F[V+5]+=dx*q*1.5;F[V+6]+=dz*q*1.5;
  if(part==='head'){F[V+3]+=f*q*19;F[V+4]-=r*q*15}else{F[V+3]-=f*q*5;F[V+4]+=r*q*4}
  const L=part==='uaL'||part==='armL',R=part==='uaR'||part==='armR';F[V+7]-=(f*(L?17:3.6)+Math.abs(r)*(L?6:1))*q*(L||R?1:.8);F[V+8]-=(f*(R?17:3.6)+Math.abs(r)*(R?6:1))*q*(L||R?1:.8);
  if(part&&(part[0]==='t'&&part!=='torso'||part[0]==='l')){F[V+9]+=q*7.5;F[V+1]+=(part[2]==='L'||part[3]==='L'?-1:1)*q*5}else F[V+9]+=q*1.3*Math.max(0,.6-h);this.flOn=1;this.flT=this.G.time},
 springs(dt){const F=this.fl;if(!F||!this.flOn)return;let e=0;const n=dt>.02?Math.ceil(dt/.0167):1,d=Math.min(dt,.1)/n;for(let i=0;i<10;i++){let p=F[i],v=F[i+10];for(let k=0;k<n;k++){v+=(-FLK[i]*p-FLC[i]*v)*d;p+=v*d}const m=FLM[i];if(p>m){p=m;if(v>0)v*=-.2}else if(p<-m){p=-m;if(v<0)v*=-.2}F[i]=p;F[i+10]=v;e+=Math.abs(p)+Math.abs(v)*.05}if(e<.004){F.fill(0);this.flOn=0}},
 // ---- knockback, host only: speed that dies out quickly, stopped by walls. Hitting one hard hurts
 shove(P,dx,dz,t){if(this.dead||this.D.tier>2&&P<300)return;const l=Math.hypot(dx,dz);if(l<.01||P<6)return;const T=this.D.tier,v=P*.0092*(KTYPE[t]??1)/this.mass();this.kx=(this.kx||0)+dx/l*v;this.kz=(this.kz||0)+dz/l*v;const s=Math.hypot(this.kx,this.kz),m=KNCAP[T];if(s>m){this.kx*=m/s;this.kz*=m/s}},
 slide(dt){const kx=this.kx||0,kz=this.kz||0,v=Math.hypot(kx,kz);if(v<.06){this.kx=this.kz=0;return}const G=this.G,W=G.world;if(this.sf||this.leap||this.charge||this.dn){this.kx=this.kz=0;return}
  const x=this.x+kx*dt,z=this.z+kz*dt,r=this.D.r*.55,ux=kx/v,uz=kz/v,ok=(x,z)=>W.walk(x,z,this.y,.47);if(ok(x+ux*r,z+uz*r)&&ok(x,z)){this.x=x;this.z=z;this.y=damp(this.y,W.h(x,z),16,dt)}
  else{// against the wall
   if(v>2.1&&this.D.tier<2&&!(this.wlT>G.time)&&W.ray(this.x,this.y+this.g.top*.55,this.z,ux,0,uz,this.D.r+.75)){const t=W.hit.t;this.wlT=G.time+2;this.stun=Math.max(this.stun,.5);G.ev(['wl',this.nid,+(this.x+ux*(t-.03)).toFixed(2),+(this.y+this.g.top*.6).toFixed(2),+(this.z+uz*(t-.03)).toFixed(2),Math.round(ux*10),Math.round(uz*10)]);G.hurtZed(this,Math.min(60,this.max*.10),'blast','torso',this.kO||0,{dot:1});if(this.dead)return}
   this.kx=this.kz=0;return}
  const k=Math.exp(-6.4*dt);this.kx*=k;this.kz*=k},
 // ---- off their feet. The body turns into a ragdoll, lies there for a moment and climbs back up
 power(P,dx,dz,up,t){const G=this.G,T=this.D.tier;if(this.sf&&this.sf<7){const n=G.time;this.kP=(this.kP||0)*Math.exp(-(n-(this.kPt||0))*4)+P;this.kPt=n;if(this.kP>70*Math.pow(this.sk,2)){this.kP=0;const l=Math.hypot(dx,dz)||1;this.drop(dx/l*1.6,dz/l*1.6)}return}if(T>2||this.dn||this.sf||this.leap||this.charge||this.frz>.5||this.rage>0)return;const now=G.time;this.kP=(this.kP||0)*Math.exp(-(now-(this.kPt||0))*8)+P*(t==='fire'?.7:t==='shock'?.4:1);this.kPt=now;if(this.kP<KDTHR[T]*(this.arm>0?1.4:1)*Math.pow(this.sk,1.5)||now<(this.kdT||0))return;this.kP=0;const l=Math.hypot(dx,dz)||1,v=clamp(1.7+P/this.mass()*.0046,2.0,t==='blast'?5.4:4.0);this.kdT=now+7;G.ev(['zk',this.nid,Math.round(dx/l*v*10),Math.round((t==='blast'?up+1.7:up+.5)*10),Math.round(dz/l*v*10),Math.round((T>1?1.0:1.25)*(1+.3*Math.random())*10)])},
 knock(vx,vy,vz,d){if(this.dead||this.hidden||this.dn)return;this.pose();const q=this.jp;let has;if(this.gone.size){const p=bodyPieces(this.id_,NOSET,this.gone).find(p=>p.has(0)||p.has(2));if(p)has=p.has}
  const g=new Ragdoll(this.g,q,vx*.70,vy,vz*.70,[q[6]-vx*.02,q[7],q[8]-vz*.02,vx*.42,vy*.2,vz*.42,1.0*this.g.sc],has);this.dn={g,t:0,d,st:0,yaw:this.yaw,ax:this.x,ay:this.y,az:this.z,R:null};this.atk=null;this.at=0;this.beamT=0;this.kx=this.kz=0;this.spd=0;this.bw=null;this.late_=null;this.chg=0;this.stag=0;this.say(pickOf(['snarl1','groan3','snarl2']),.9,{gap:.05})},
 downed(dt){const D=this.dn,G=this.G,W=G.world,g=D.g,p=g.p;D.t+=dt;const k=g.has(0)?0:3;
  if(D.st===0){const was=g.sleep;g.step(dt,(x,z,y)=>W.floor(x,z,y+.35),(q,i,r)=>W.push(q,i,r));if(!D.hit&&p[k+1]<this.y+.35*this.g.sc){D.hit=1;Snd.play('land',{x:p[k],y:p[k+1],z:p[k+2],v:.8*Math.min(1.3,this.g.sc),r:.8,gap:.05});if(this.wd.length)G.fx.bleed(p[k],p[k+1],p[k+2],.10,this.bile)}
   if(this.host){if(W.walk(p[k],p[k+2],this.y,.9)){this.x=p[k];this.z=p[k+2];this.y=W.h(this.x,this.z)}}
   else if(D.t>.45&&!was){// stay with the host's version of the fall
    const ex=this.x-p[k],ez=this.z-p[k+2],e=Math.hypot(ex,ez);if(e>.12&&e<3){const f=Math.min(1,dt*3);for(let i=0;i<45;i+=3){p[i]+=ex*f;p[i+2]+=ez*f;g.o[i]+=ex*f;g.o[i+2]+=ez*f}}}
   if(D.t>=D.d){// which way round is it lying?
    g.pose();const J=Pose.jp,R=Pose.jr[g.has(2)?2:0];let hx=J[g.has(2)?9:3]-J[0],hz=J[g.has(2)?11:5]-J[2];const l=Math.hypot(hx,hz);if(l<.08){hx=-Math.sin(this.yaw);hz=-Math.cos(this.yaw)}else{hx/=l;hz/=l}const up=R[5]>0?1:-1;D.up=up;D.R={p:Float32Array.from(J),r:Pose.jr.map(m=>Float32Array.from(m))};D.yaw=Math.atan2(-hx*up,-hz*up);const o=this.g.hip*.5*up,s=Math.sin(D.yaw),c=Math.cos(D.yaw);let x=J[0]+s*o,z=J[2]+c*o;if(!W.walk(x,z,this.y,.9)){x=this.x;z=this.z}D.ax=x;D.az=z;D.ay=Math.max(W.floor(x,z,this.y+.5),this.y-.4);if(this.host){this.x=x;this.z=z;this.y=W.h(x,z);this.yaw=D.yaw}D.st=1;D.t=0;D.u=(this.D.st==='quad'?.55:this.D.tier>1?1.25:1.0);this.say(pickOf(['groan1','groan2','groan4']),.7,{gap:.2})}}
  else if(D.t>=D.u){this.dn=null;this.cd=Math.max(this.cd,.25);this.spd=0;this.fl&&this.fl.fill(0)}
  if(this.host){this.nav[0]=this.x;this.nav[1]=this.z;this.px=this.x;this.pz=this.z;this.stT=0}},
 // the pose while down and while getting up; leaves its result in Pose like any other
 poseDown(e){const D=this.dn;if(D.st===0){D.g.pose();return}const k=clamp(D.t/D.u,0,1),quad=this.D.st==='quad',h=smooth(.55,1,k);e.x=lerp(D.ax,this.x,h);e.y=lerp(D.ay,this.y,h);e.z=lerp(D.az,this.z,h);e.yaw=D.yaw+angD(D.yaw,this.yaw)*h;e.spd=0;e.atk=null;e.look=0;e.stag=quad?0:.55*Math.sin(k*3.1416);e.cr=quad?.2*(1-k):.5*(1-smooth(.35,1,k));e.fl=null;poseZed(this.g,e);
  if(!quad){const a=-D.up*1.45*(1-smooth(.10,.86,k));if(Math.abs(a)>.002)Pose.tip(a,Math.cos(e.yaw),-Math.sin(e.yaw),e.x,e.y+.04,e.z)}Pose.toward(D.R,1-smooth(0,quad?1:.45,k))},
 // height of the middle of the body, whatever it is doing
 mid(k){return this.dn?this.y+(this.dn.st?.5:.28):this.sf||this.ow?this.y+this.O[4]*Math.min(.45,this.g.top*k):this.y+this.g.top*k},
 // the chest itself, for things that have to aim
 core(){const q=this.jp;if((this.dn||this.ow)&&this.mat0)return[q[6],q[7],q[8]];return[this.x,this.y+this.g.top*.6,this.z]}
});
Object.assign(Pose,{
 // turn the whole finished pose about a point: angle a around a level axis (ax,0,az)
 tip(a,ax,az,x,y,z){const c=Math.cos(a),s=Math.sin(a),k=1-c,m=this.t[0];m[0]=c+ax*ax*k;m[1]=-az*s;m[2]=ax*az*k;m[3]=az*s;m[4]=c;m[5]=-ax*s;m[6]=ax*az*k;m[7]=ax*s;m[8]=c+az*az*k;this.turn(m,x,y,z)},
 turn(m,x,y,z){const q=this.jp,b=this.t[5];for(let i=0;i<NB;i++){const k=i*3,u=q[k]-x,v=q[k+1]-y,w=q[k+2]-z;q[k]=x+m[0]*u+m[1]*v+m[2]*w;q[k+1]=y+m[3]*u+m[4]*v+m[5]*w;q[k+2]=z+m[6]*u+m[7]*v+m[8]*w;const r=this.jr[i];R3.mul(b,m,r);for(let j=0;j<9;j++)r[j]=b[j]}},
 // blend the finished pose towards a kept one
 toward(R,w){if(w<=.001)return;const q=this.jp,v=1-w;for(let i=0;i<NB*3;i++)q[i]=q[i]*v+R.p[i]*w;for(let i=0;i<NB;i++){const a=this.jr[i],b=R.r[i];let ux=a[1]*v+b[1]*w,uy=a[4]*v+b[4]*w,uz=a[7]*v+b[7]*w,fx=a[2]*v+b[2]*w,fy=a[5]*v+b[5]*w,fz=a[8]*v+b[8]*w;let l=Math.hypot(ux,uy,uz);if(l<.05){ux=b[1];uy=b[4];uz=b[7];l=1}ux/=l;uy/=l;uz/=l;const d=ux*fx+uy*fy+uz*fz;fx-=ux*d;fy-=uy*d;fz-=uz*d;l=Math.hypot(fx,fy,fz);if(l<.05){const e=ux*b[2]+uy*b[5]+uz*b[8];fx=b[2]-ux*e;fy=b[5]-uy*e;fz=b[8]-uz*e;l=Math.hypot(fx,fy,fz)||1}fx/=l;fy/=l;fz/=l;R3.cols(a,uy*fz-uz*fy,uz*fx-ux*fz,ux*fy-uy*fx,ux,uy,uz,fx,fy,fz)}}
});
// ---- the dead have weight too: bullets and blasts move what is lying around
// one blast after another must not add up to orbit: at most 5 m/s up and 8 m/s sideways
const tame=(p,o,j)=>{const u=5/60,s=8/60,h=Math.hypot(p[j]-o[j],p[j+2]-o[j+2]);if(p[j+1]-o[j+1]>u)o[j+1]=p[j+1]-u;if(h>s){const k=s/h;o[j]=p[j]-(p[j]-o[j])*k;o[j+2]=p[j+2]-(p[j+2]-o[j+2])*k}};
Ragdoll.prototype.wake=function(){this.sleep=false;this.still=0;this.age=Math.min(this.age,2.6)};
Object.assign(Fx.prototype,{
 // a bullet passes: whatever body it meets first gets a push where it was hit
 poke(o,d,len,P,bile){let b=null,bt=len,bi=0;for(const c of this.corpses){if(c.sink||c.cool>.25)continue;const p=c.rag.p,k=c.rag.has(0)?0:3,x=p[k]-o[0],y=p[k+1]-o[1],z=p[k+2]-o[2],a=x*d[0]+y*d[1]+z*d[2],s=1.15*c.rig.sc;if(a<-s||a-s>bt||x*x+y*y+z*z-a*a>s*s)continue;const r=.135*c.rig.sc;for(let i=0;i<15;i++){if(!c.rag.act[i])continue;const j=i*3,u=p[j]-o[0],v=p[j+1]-o[1],w=p[j+2]-o[2],t=u*d[0]+v*d[1]+w*d[2];if(t>0&&t<bt&&u*u+v*v+w*w-t*t<r*r){bt=t;b=c;bi=i}}}
  for(const g of this.gibs){const u=g.A[0]-o[0],v=g.A[1]-o[1],w=g.A[2]-o[2],t=u*d[0]+v*d[1]+w*d[2];if(t>0&&t<bt&&u*u+v*v+w*w-t*t<.02){bt=t;b=g;bi=-1}}
  if(!b)return false;const v=clamp(P*.022,.5,6)/60;if(bi<0){b.rest=0;b.still=0;for(let k=0;k<3;k++){b.oA[k]-=d[k]*v*1.6;b.oB[k]-=d[k]*v*.7}b.oA[1]-=v*.5;b.sp+=rand(-6,6)}
  else{const R=b.rag,p=R.p,m=1/Math.pow(b.rig.sc,1.6),x=p[bi*3],y=p[bi*3+1],z=p[bi*3+2];R.wake();b.c=null;for(let i=0;i<15;i++){const j=i*3,f=v*m*Math.max(0,1-Math.hypot(p[j]-x,p[j+1]-y,p[j+2]-z)/.55);R.o[j]-=d[0]*f;R.o[j+1]-=d[1]*f*.5+f*.35;R.o[j+2]-=d[2]*f}}
  const x=o[0]+d[0]*bt,y=o[1]+d[1]*bt,z=o[2]+d[2]*bt;if(!(b.frz>.5)){this.blood(x,y,z,d[0],Math.max(.05,d[1]+.25),d[2],clamp(P/160,.12,.6),b.bile?[.35,.4,.03]:null);this.bleed(x,y,z,.04,b.bile)}Snd.play('flesh1',{x,y,z,v:.35,gap:.07});return true},
 // a blast picks up everything loose around it
 heave(x,y,z,r,pw){for(const c of this.corpses){if(c.sink||c.boss)continue;const R=c.rag,p=R.p,k=R.has(0)?0:3,d=Math.hypot(p[k]-x,p[k+1]-y,p[k+2]-z);if(d>r*1.35)continue;R.wake();c.c=null;const v=pw*(1-d/(r*1.35))/Math.pow(c.rig.sc,1.6);for(let i=0;i<15;i++){const j=i*3,a=p[j]-x,b=p[j+1]-y+.5,e=p[j+2]-z,l=Math.hypot(a,b,e)||1;R.o[j]-=a/l*v/60;R.o[j+1]-=(Math.abs(b/l)*.7+.35)*v/60;R.o[j+2]-=e/l*v/60;tame(p,R.o,j)}}
  for(const g of this.gibs){const A=g.A,d=Math.hypot(A[0]-x,A[1]-y,A[2]-z);if(d>r*1.5)continue;const v=pw*1.3*(1-d/(r*1.5))/60,l=d||1;g.rest=0;g.still=0;for(const[q,o]of[[g.A,g.oA],[g.B,g.oB]]){o[0]-=(A[0]-x)/l*v*rand(.7,1.3);o[1]-=v*rand(.5,1.1);o[2]-=(A[2]-z)/l*v*rand(.7,1.3);tame(q,o,0)}g.sp+=rand(-9,9)}
  for(const g of this.chunks){const d=Math.hypot(g.x-x,g.y-y,g.z-z);if(d>r*1.5||g.t<.1)continue;const v=pw*1.3*(1-d/(r*1.5)),l=d||1;g.rest=0;g.vx=clamp(g.vx+(g.x-x)/l*v,-8,8);g.vy=Math.min(6,g.vy+v*rand(.4,.9));g.vz=clamp(g.vz+(g.z-z)/l*v,-8,8);g.w=rand(-14,14)}}
});
// ---- the gun in your hands: a mass on springs. 0 back, 1 up, 2 side, 3 muzzle climb, 4 swing, 5 roll
const RCK=[420,300,260,340,260,240],RCC=[22,17,17,19,17,15];
Object.assign(Me.prototype,{
 gunKick(w){if(this.bot)return;const R=this.rcs||(this.rcs=[new Float32Array(12),new Float32Array(12)]),F=R[w.dual&&this.side?1:0],E=w.rec[0],a=1-.42*this.adsV,k=(1-.45*Math.min(.75,this.mod('rec')))*(w.loop?.8:1),s=Math.random()<.5?-1:1;F[6]+=(.26+Math.min(E,.075)*44)*k*(1-.3*this.adsV);F[7]+=(.05+E*7)*k*a;F[8]+=s*(.04+E*5.5)*k*a*Math.random();F[9]+=(.55+Math.min(E,.08)*98)*k*(1-.62*this.adsV);F[10]+=s*(.15+E*34)*k*a*(.4+Math.random()*.6);F[11]+=-s*(.25+E*52)*k*a*(.4+Math.random()*.6);
  // the shoulder takes it: a heavy gun moves the person behind it
  this.cr_=(this.cr_||0)+s*(.02+E*3.6)*k;this.cz_=Math.min(.05,(this.cz_||0)+E*.42*k);
  if(E>.03&&this.hold<0&&!this.climb&&!this.down){const v=Math.min(1.5,E*15)*(this.cr>.5?.45:1)*(this.ground?1:1.35),c=Math.cos(this.pitch);this.vx-=Math.sin(this.yaw)*c*v;this.vz-=Math.cos(this.yaw)*c*v;if(!this.ground)this.vy-=Math.sin(this.pitch)*v*.8}},
 gunSprings(dt){const R=this.rcs;this.cr_=damp(this.cr_||0,0,10,dt);this.cz_=damp(this.cz_||0,0,9,dt);if(!R)return;const n=Math.max(1,Math.ceil(dt/.006)),d=Math.min(dt,.05)/n;for(const F of R)for(let i=0;i<6;i++){let p=F[i],v=F[i+6];if(!p&&!v)continue;for(let k=0;k<n;k++){v+=(-RCK[i]*p-RCC[i]*v)*d;p+=v*d}if(Math.abs(p)+Math.abs(v)*.01<1e-5)p=v=0;F[i]=clamp(p,-.6,.6);F[i+6]=v}}
});
const NOKICK=new Float32Array(12);
