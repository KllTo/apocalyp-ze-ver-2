// Things that crawl do not care which way is down. Walls and ceilings are ground to them.
// The host steers them over the real collision boxes with short rays; everybody else gets the height and which surface it is on.
// sf: 0 on the floor, 1-4 on a wall (+x -x +z -z), 5 on a ceiling, 7 in the air. On a surface yaw turns in its own plane: 0 is up a wall
const SN=[[0,1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0]],SA=[[1,0,0],[0,0,1],[0,0,-1],[-1,0,0],[1,0,0],[-1,0,0]],SB=[[0,0,1],[0,1,0],[0,1,0],[0,1,0],[0,1,0],[0,0,1]];
const sOf=h=>h.nx>.5?1:h.nx<-.5?2:h.nz>.5?3:h.nz<-.5?4:h.ny<-.5?5:0,FV=[0,0,0];
Object.assign(Zed.prototype,{
 fwdV(){const i=this.sf===7?0:this.sf,A=SA[i],B=SB[i],s=Math.sin(this.yaw),c=Math.cos(this.yaw);FV[0]=A[0]*s+B[0]*c;FV[1]=A[1]*s+B[1]*c;FV[2]=A[2]*s+B[2]*c;return FV},
 yawOf(sf,x,y,z){const A=SA[sf],B=SB[sf];return Math.atan2(x*A[0]+y*A[1]+z*A[2],x*B[0]+y*B[1]+z*B[2])},
 // move there now, let the eye follow
 snap(x,y,z){const o=this.of||(this.of=[0,0,0]);o[0]+=this.x-x;o[1]+=this.y-y;o[2]+=this.z-z;const l=Math.hypot(o[0],o[1],o[2]);if(l>1)for(let i=0;i<3;i++)o[i]/=l;this.x=x;this.y=y;this.z=z},
 // ---- on the floor: is there a wall worth climbing?
 scout(T,dx,dz,d){const W=this.G.world,y=this.y;let b=null,bs=1e9;const a0=Math.random()*.45;for(let i=0;i<14;i++){const a=a0+i*.4488,x=Math.sin(a),z=Math.cos(a);if(!W.ray(this.x,y+.5,this.z,x,0,z,7.5))continue;const h=W.hit,n=sOf(h),t=h.t;if(!n||n===5||h.b>=0||t<.3)continue;const s=t+(1-(x*dx+z*dz)/d)*2.2+Math.random()*2.6;if(s>=bs)continue;const N=SN[n],wx=this.x+x*t,wz=this.z+z*t,qx=wx+N[0]*.42,qz=wz+N[2]*.42;if(!W.walk(qx,qz,y,.5))continue;let ok=1;for(const k of[1.1,1.9,2.7]){if(!(W.ray(qx,y+k,qz,-N[0],0,-N[2],.66)&&W.hit.t>.2&&W.hit.b<0)){ok=0;break}}if(!ok||W.ray(qx,y+.3,qz,0,1,0,2.7)||!W.clear(this.x,this.z,qx,qz,y))continue;bs=s;b={x:qx,z:qz,wx,wz,c:n,t:3.2,bl:0}}
  if(!b)return false;const H=W.ray(b.x,y+.3,b.z,0,1,0,13)?W.hit.t+.3:0;b.H=H;b.roof=H>2.5&&H<8.6&&Math.random()<(H<5.4?.8:.55);this.wp=b;return true},
 wallThink(dt,T,dx,dz,d,sp){const G=this.G,W=G.world,p=this.wp;if(p){p.t-=dt;const x=p.x-this.x,z=p.z-this.z,l=Math.hypot(x,z);if(p.t<=0||p.bl>.4||d<2.2){this.wp=null;this.clT=rand(2,4);return false}if(l<.32){this.mount(p);return true}const gx=x/l,gz=z/l;this.turn(gx,gz,dt,6);this.spd=damp(this.spd,sp*clamp(.3+.8*Math.cos(angD(this.yaw,Math.atan2(gx,gz))),.2,1),8,dt);const s=Math.min(l,this.spd*dt),nx=this.x+gx*s,nz=this.z+gz*s;if(W.walk(nx,nz,this.y,.5)){this.x=nx;this.z=nz;this.y=damp(this.y,W.h(nx,nz),14,dt)}else p.bl+=dt;this.stT=0;return true}
  this.clT=(this.clT??rand(.2,1.6))-dt;if(this.clT>0||d<4.4||d>30||this.slowF||this.frz>.1)return false;this.clT=rand(1,2.2);
  // only where it leads somewhere: the prey has to be in the same open space
  if(Math.random()>.82||!W.los(this.x,this.y+1.9,this.z,T.x,T.y+1.7,T.z))return false;return this.scout(T,dx,dz,d)&&this.wallThink(dt,T,dx,dz,d,sp)},
 mount(p){this.wp=null;const y0=this.y,N=SN[p.c],W=this.G.world;let gx=p.wx,gz=p.wz;if(!W.ray(p.x,y0+.5,p.z,-N[0],0,-N[2],.9)||W.hit.b>=0){this.clT=rand(2,4);return}gx=p.x-N[0]*W.hit.t;gz=p.z-N[2]*W.hit.t;this.sf=p.c;this.snap(gx,y0+.5,gz);this.yaw=0;this.air=0;this.sv={t:0,y0,roof:p.roof,H:p.H,h:rand(1.7,Math.min(3.6,Math.max(1.8,(p.H||9)-1.2))),jt:.4,rr:rand(1.4,4.2),rw:rand(4.2,7),pt:0,p:[this.x,this.y,this.z],idle:0};this.say('hiss',.7,{gap:.1})},
 // ---- on the wall or the ceiling
 surf(dt,T,dx,dz,d){const G=this.G,S=this.sv||(this.sv={t:0,y0:T.y,roof:false,H:0,h:2.4,jt:.2,rr:3,rw:6,pt:0,p:[0,0,0],idle:0});S.t+=dt;if(S.t>16||S.t>7&&d>22||this.y>S.y0+(S.H>2.5?S.H+.3:5.2))return this.drop(0,0);const top=this.sf===5;
  if((S.jt-=dt)<=0&&S.t>.55){S.jt=.13;if(d<(top?S.rr:S.rw)*(S.idle>.5?1.7:1)&&this.pounce(T,d))return}
  let sp=this.D.sp*.95*G.diff.sp*(.92+.16*((this.seed*13)%1))*af_(this);if(this.sklT>G.time)sp*=.7;if(this.slowF)sp*=.5;if(this.frz>.1)sp*=1-.6*this.frz;
  const N=SN[this.sf];let wx=dx/d,wy=0,wz=dz/d;if(top){if(d<.5){wx*=.2;wz*=.2}}else{const h=this.y-S.y0,q=wx*N[0]+wz*N[2],lx=wx-q*N[0],lz=wz-q*N[2],lat=Math.hypot(lx,lz)*d;if(S.roof){wx=lx*.4;wz=lz*.4;wy=1}else{wy=clamp((S.h-h)*1.3,-1,1);wx=lx;wz=lz;if(lat<1.1){wx*=lat/1.1;wz*=lat/1.1;if(Math.abs(S.h-h)<.35){S.idle+=dt;if(S.idle>1.5){if(S.H>2.5&&S.H<9.2&&!S.up){S.up=1;S.roof=true}else return this.drop(0,0)}}}}}
  // keep off each other
  for(const o of G.zeds.values()){if(o===this||o.dead||o.sf!==this.sf)continue;const a=this.x-o.x,b=this.y-o.y,c=this.z-o.z,q=a*a+b*b+c*c;if(q<.9&&q>1e-5){const l=Math.sqrt(q),f=(.95-l)*1.3/l;wx+=a*f;wy+=b*f;wz+=c*f}}
  const want=this.yawOf(this.sf,wx,wy,wz),sit=!top&&!S.roof&&S.idle>0&&Math.hypot(wx,wy,wz)<.25;if(!sit)this.yaw+=clamp(angD(this.yaw,want),-7*dt,7*dt);this.spd=damp(this.spd,sit?0:sp*clamp(.2+.85*Math.cos(angD(this.yaw,want)),.2,1),9,dt);
  let left=Math.min(this.spd*dt,.6);while(left>1e-4){const s=Math.min(.12,left);left-=s;if(!this.crawl(s))return}
  if((S.pt+=dt)>1.1){const m=Math.hypot(this.x-S.p[0],this.y-S.p[1],this.z-S.p[2]);S.pt=0;S.p=[this.x,this.y,this.z];if(m<.3&&S.idle<=0)this.drop(0,0)}},
 // one short step along the surface. Corners inside and out carry it from one face to the next
 crawl(ds){const W=this.G.world,N=SN[this.sf],F=this.fwdV(),fx=F[0],fy=F[1],fz=F[2],o=.27;let x=this.x+N[0]*o,y=this.y+N[1]*o,z=this.z+N[2]*o;
  if(W.ray(x,y,z,fx,fy,fz,ds+.26)){const h=W.hit,n=sOf(h);if(n===0&&W.walk(x,z,y-o,1)){this.land(x,z);return false}if(n===0||h.b>=0||n===this.sf){this.drop(0,0);return false}this.onto(n,x+fx*h.t,y+fy*h.t,z+fz*h.t,N[0],N[1],N[2]);return true}
  x+=fx*ds;y+=fy*ds;z+=fz*ds;if(W.ray(x,y,z,-N[0],-N[1],-N[2],o+.24)){const h=W.hit;if(h.b>=0){this.drop(0,0);return false}this.x=x-N[0]*h.t;this.y=y-N[1]*h.t;this.z=z-N[2]*h.t;return true}
  // the edge: feel round it
  const q=o+.10,ex=x-N[0]*q+fx*.22,ey=y-N[1]*q+fy*.22,ez=z-N[2]*q+fz*.22;if(W.ray(ex,ey,ez,-fx,-fy,-fz,.6)){const h=W.hit,n=sOf(h);if(n&&n!==this.sf&&h.b<0){this.onto(n,ex-fx*h.t,ey-fy*h.t,ez-fz*h.t,-N[0],-N[1],-N[2]);return true}}
  this.drop(0,0);return false},
 onto(n,x,y,z,hx,hy,hz){this.sf=n;this.snap(x,y,z);this.yaw=this.yawOf(n,hx,hy,hz);if(this.sv&&n===5)this.sv.roof=false;this.crawl_=0},
 // ---- letting go: at the throat of whoever is below, or because it was shot off
 pounce(T,d){const W=this.G.world,N=SN[this.sf],dx=T.x-this.x,dz=T.z-this.z,l=d||1;let x=T.x-dx/l*.72+(T.vx||0)*.22,z=T.z-dz/l*.72+(T.vz||0)*.22,y=W.h(x,z);if(y<-50||Math.abs(y-T.y)>1.5&&!(T.hold>=0)){const c=W.nearH(T.x,T.z);if(c<0)return false;x=W.OX+(c%W.NX+.5)*W.CS;z=W.OZ+(Math.floor(c/W.NX)+.5)*W.CS;y=W.H[c]}
  const ox=this.x+N[0]*.4,oy=this.y+N[1]*.4,oz=this.z+N[2]*.4,D=Math.hypot(x-ox,y+.5-oy,z-oz);if(D>13||!W.los(ox,oy,oz,x,y+.6,z))return false;const t=clamp(D/9.5,.36,.95);this.go7();this.yaw=Math.atan2(x-ox,z-oz);this.fly={t:0,d:t,a:[ox,oy,oz],b:[x,y,z],h:this.y>y+3?.15:.55};this.G.zedEv(this,'lunge',t*1.9);return true},
 go7(){const N=SN[this.sf]||SN[0];this.snap(this.x+N[0]*.3,this.y+N[1]*.3,this.z+N[2]*.3);const F=this.fwdV(),h=Math.hypot(F[0],F[2]);this.yaw=h>.25?Math.atan2(F[0],F[2]):Math.atan2(N[0]||.01,N[2]);this.sf=7;this.sv=null;this.wp=null},
 drop(kx,kz){if(!this.sf||this.sf===7&&this.fly)return;const N=this.sf===7?SN[0]:SN[this.sf];if(this.sf!==7)this.go7();this.fly={f:1,t:0,vx:N[0]*1.7+kx,vy:0,vz:N[2]*1.7+kz}},
 flight(dt){const L=this.fly,W=this.G.world;if(!L){this.fly={f:1,t:0,vx:0,vy:0,vz:0};return}L.t+=dt;if(!L.f){const k=Math.min(1,L.t/L.d),a=L.a,b=L.b,e=k*.45+k*k*.55;this.x=lerp(a[0],b[0],k);this.z=lerp(a[2],b[2],k);this.y=lerp(a[1],b[1],L.a[1]>L.b[1]+1?e:k)+Math.sin(k*3.1416)*L.h;this.spd=3;if(k>=1){this.land(this.x,this.z);this.cd=.35}return}
  L.vy-=15*dt;const n=Math.max(1,Math.ceil(Math.abs(L.vy)*dt/.25));for(let i=0;i<n;i++){const h=dt/n,nx=this.x+L.vx*h,nz=this.z+L.vz*h,m=Math.hypot(L.vx,L.vz);if(m>.05&&!W.ray(this.x,this.y+.2,this.z,L.vx/m,0,L.vz/m,m*h+.3)){this.x=nx;this.z=nz}else L.vx=L.vz=0;this.y+=L.vy*h;const f=W.floor(this.x,this.z,this.y+.35);if(this.y<=f+.02||this.y<-3){const g=W.h(this.x,this.z);
     if(g>-50&&Math.abs(g-this.y)<.8){const hard=L.vy<-6;this.land(this.x,this.z);if(hard){this.stun=Math.max(this.stun,.45);Snd.play('land',{x:this.x,y:this.y,z:this.z,v:.6,gap:.05})}return}
     // came down on something it cannot walk on: hop to the nearest ground
     const c=W.nearH(this.x,this.z);if(c<0||this.y<-3){this.land(this.x,this.z);return}const x=W.OX+(c%W.NX+.5)*W.CS,z=W.OZ+(Math.floor(c/W.NX)+.5)*W.CS;this.fly={t:0,d:.4,a:[this.x,f>-3?f:this.y,this.z],b:[x,W.H[c],z],h:.7};return}}},
 land(x,z){const W=this.G.world,s=this.sf;this.sf=0;this.sv=this.fly=this.wp=null;this.air=0;if(s&&s!==7){const F=[...this.fwdV()],N=SN[s];this.yaw=Math.atan2(N[0],N[2]);if(Math.abs(F[1])<.5)this.yaw=Math.atan2(F[0],F[2])}let y=W.h(x,z);if(y<-50){const c=W.nearH(x,z);if(c<0){this.G.relocate(this);y=this.y;x=this.x;z=this.z}else{x=W.OX+(c%W.NX+.5)*W.CS;z=W.OZ+(Math.floor(c/W.NX)+.5)*W.CS;y=W.H[c]}}this.snap(x,y,z);this.clT=rand(4,8);this.navT=0;this.nav[0]=x;this.nav[1]=z;this.px=x;this.pz=z;this.stT=0;this.stuck=0},
 // ---- everybody: turn the body to the surface, smoothly
 orient(dt){const sf=this.sf===7?0:this.sf||0,o=this.of;if(o&&(o[0]||o[1]||o[2])){const k=Math.exp(-11*dt);for(let i=0;i<3;i++)o[i]=Math.abs(o[i])<.002?0:o[i]*k}if(!this.sf&&!this.ow){this.lyw=this.yaw;return}const N=SN[sf],F=this.fwdV(),fx=F[0],fy=F[1],fz=F[2];let O=this.O;if(!O)O=this.O=new Float64Array(9);
  if(!this.ow){const s=Math.sin(this.lyw??this.yaw),c=Math.cos(this.lyw??this.yaw);R3.cols(O,c,0,-s,0,1,0,s,0,c);this.ow=1}const k=1-Math.exp(-(this.sf===7?7.5:this.sf?12:9)*dt);let ux=O[1],uy=O[4],uz=O[7],gx=O[2],gy=O[5],gz=O[8];if(ux*N[0]+uy*N[1]+uz*N[2]<-.8){ux+=gx*.4;uy+=gy*.4;uz+=gz*.4}if(gx*fx+gy*fy+gz*fz<-.8){gx+=O[0]*.4;gy+=O[3]*.4;gz+=O[6]*.4}
  ux+=(N[0]-ux)*k;uy+=(N[1]-uy)*k;uz+=(N[2]-uz)*k;let l=1/(Math.hypot(ux,uy,uz)||1);ux*=l;uy*=l;uz*=l;gx+=(fx-gx)*k;gy+=(fy-gy)*k;gz+=(fz-gz)*k;const d=ux*gx+uy*gy+uz*gz;gx-=ux*d;gy-=uy*d;gz-=uz*d;l=Math.hypot(gx,gy,gz);if(l<.05){gx=fx;gy=fy;gz=fz;const e=ux*gx+uy*gy+uz*gz;gx-=ux*e;gy-=uy*e;gz-=uz*e;l=Math.hypot(gx,gy,gz)||1}gx/=l;gy/=l;gz/=l;R3.cols(O,uy*gz-uz*gy,uz*gx-ux*gz,ux*gy-uy*gx,ux,uy,uz,gx,gy,gz);
  if(!this.sf&&uy>.9992&&gx*fx+gz*fz>.999)this.ow=0}
});
