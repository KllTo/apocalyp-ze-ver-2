// Collision, ray casts and navigation over the baked map, including the things in it that can be smashed.
class World{constructor(W){this.W=W;
  // the map only stores walls and floors: every roofed room gets its ceiling as a solid slab, for blood, grenades and things that crawl
  this.c=W.cols.concat(Object.keys(W.rooms).filter(k=>k!=='yard').map(k=>{const r=W.rooms[k];return[r[0],r[4],r[1],r[2],r[4]+.6,r[3],0,-1]}));this.roofs=this.c.length-W.cols.length;const n=W.nav;this.NX=n.NX;this.NZ=n.NZ;this.OX=n.OX;this.OZ=n.OZ;this.CS=n.CS;this.H=n.H;this.hit={t:0,nx:0,ny:0,nz:0,b:-1};
  // breakable things: which boxes and which ground belongs to each
  this.K=W.breaks||[];const nk=this.K.length;this.st=new Uint8Array(nk);this.kc=Array.from({length:nk},()=>[]);this.kn=Array.from({length:nk},()=>[]);this.HO=n.HO||n.H;this.BI=n.BI||new Uint8Array(this.H.length);this.H0=this.H.slice();
  // zombies plan through what they can tear down: HZ is the ground as they see it, SP what the detour through it costs
  this.HZ=this.H.slice();this.SP=new Uint8Array(this.H.length);for(let i=0;i<this.H.length;i++){const b=this.BI[i]-1;if(b<0)continue;this.kn[b].push(i);if(this.K[b].soft){this.HZ[i]=this.HO[i];this.SP[i]=36}}
  this.K.forEach(k=>{k.lo=[1e9,1e9,1e9];k.hi=[-1e9,-1e9,-1e9]});this.c.forEach((b,i)=>{const k=b[7]??-1;if(k<0)return;this.kc[k].push([i,b.slice()]);const K=this.K[k];for(let a=0;a<3;a++){K.lo[a]=Math.min(K.lo[a],b[a]);K.hi[a]=Math.max(K.hi[a],b[a+3])}});
  // broadphase grid for boxes
  this.gx=56;this.gz=43;this.g=Array.from({length:this.gx*this.gz},()=>[]);this.mk=new Uint32Array(this.c.length);this.mi=0;this.c.forEach((b,i)=>{const x0=Math.max(0,Math.floor((b[0]+56)/2)),x1=Math.min(this.gx-1,Math.floor((b[3]+56)/2)),z0=Math.max(0,Math.floor((b[2]+50)/2)),z1=Math.min(this.gz-1,Math.floor((b[5]+50)/2));for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)this.g[x+z*this.gx].push(i)});
  // extra path cost next to walls keeps bodies out of corners
  const N=this.NX*this.NZ;this.pen=new Uint8Array(N);for(let i=0;i<N;i++)this.pens(i);
  // tops nothing on the ground could reach are not climbable
  this.top=this.c.map(b=>{let g=-99;for(let x=b[0]-1;x<=b[3]+1.01;x+=.5)for(let z=b[2]-1;z<=b[5]+1.01;z+=.5){const h=this.h(x,z);if(h>g&&h<=b[4]+.1)g=h}const u=b[4]-g;if(b[7]>=0&&this.K[b[7]].h)return b[4];return g>-50&&b[1]<g+1.4&&(u>2.3||u>1.35&&Math.min(b[3]-b[0],b[5]-b[2])>2.2)?99:b[4]});
  this.holds=[];this.K.forEach((k,id)=>{if(k.h)this.holds.push({...k.h,id,i:this.holds.length})});this.fields=new Map();this.bk=Array.from({length:128},()=>[])}
 pens(i){const N=this.H.length,H=this.HZ;if(H[i]<-50){this.pen[i]=0;return}let k=0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){const j=i+a+b*this.NX;if(j<0||j>=N||H[j]<-50||Math.abs(H[j]-H[i])>.45)k++}this.pen[i]=Math.min(28,k*7)}
 // stage 2 takes a thing out of the way, anything less puts it back
 stage(id,s){const was=this.st[id];this.st[id]=s;if((was===2)===(s===2))return;const open=s===2;for(const[i,b]of this.kc[id]){const c=this.c[i];for(let k=0;k<6;k++)c[k]=open?(k===1||k===4?-90:9e5):b[k]}for(const i of this.kn[id]){this.H[i]=open?this.HO[i]:this.H0[i];const soft=this.K[id].soft;this.HZ[i]=open||soft?this.HO[i]:this.H0[i];this.SP[i]=!open&&soft?36:0}for(const i of this.kn[id])for(const o of[0,1,-1,this.NX,-this.NX,this.NX+1,this.NX-1,-this.NX+1,-this.NX-1])if(i+o>=0&&i+o<this.H.length)this.pens(i+o);for(const f of this.fields.values())f.c=-1}
 // the breakable thing standing in a cell, or -1
 inway(x,z){const c=this.cell(x,z);if(c<0)return-1;const b=this.BI[c]-1;return b>=0&&this.st[b]<2?b:-1}
 cell(x,z){const i=Math.floor((x-this.OX)/this.CS),j=Math.floor((z-this.OZ)/this.CS);return i<0||j<0||i>=this.NX||j>=this.NZ?-1:i+j*this.NX}
 h(x,z){const c=this.cell(x,z);return c<0?-99:this.H[c]}
 walk(x,z,y,st=.55){const h=this.h(x,z);return h>-50&&Math.abs(h-y)<=st}
 // which stronghold carries somebody standing here, or -1
 holdAt(x,y,z){for(const h of this.holds)if(y>h.y-.35&&x>h.b[0]-.4&&x<h.b[2]+.4&&z>h.b[1]-.4&&z<h.b[3]+.4&&this.st[h.id]<2)return h.i;return-1}
 near(x,z){return this.g[clamp(Math.floor((x+56)/2),0,this.gx-1)+clamp(Math.floor((z+50)/2),0,this.gz-1)*this.gx]}
 // highest support under a point, not above y+step
 floor(x,z,y,r=0){let f=-3;const L=this.near(x,z);for(let i=0;i<L.length;i++){const b=this.c[L[i]];if(x>b[0]-r&&x<b[3]+r&&z>b[2]-r&&z<b[5]+r&&b[4]<=y&&b[4]>f)f=b[4]}return f}
 // walks the 2 m grid, so the cost follows the length of the ray and not the size of the plant
 ray(ox,oy,oz,dx,dy,dz,mx){const H=this.hit,C=this.c,mk=this.mk,m=++this.mi;let bt=mx,ax=-1,bi=-1;const ix=1/(dx||1e-9),iy=1/(dy||1e-9),iz=1/(dz||1e-9);
  let gx=Math.floor((ox+56)/2),gz=Math.floor((oz+50)/2);const sx=dx>0?1:-1,sz=dz>0?1:-1;let tx=((gx+(dx>0?1:0))*2-56-ox)*ix,tz=((gz+(dz>0?1:0))*2-50-oz)*iz;const ex=Math.abs(2*ix),ez=Math.abs(2*iz);
  for(let n=0;n<140;n++){if(gx>=0&&gz>=0&&gx<this.gx&&gz<this.gz){const L=this.g[gx+gz*this.gx];for(let q=0;q<L.length;q++){const i=L[q];if(mk[i]===m)continue;mk[i]=m;const b=C[i];if(b[6]===1)continue;let a=(b[0]-ox)*ix,c=(b[3]-ox)*ix,t0,t1,k=0;if(a<c){t0=a;t1=c}else{t0=c;t1=a}a=(b[1]-oy)*iy;c=(b[4]-oy)*iy;if(a>c){const w=a;a=c;c=w}if(a>t0){t0=a;k=1}if(c<t1)t1=c;if(t0>t1)continue;a=(b[2]-oz)*iz;c=(b[5]-oz)*iz;if(a>c){const w=a;a=c;c=w}if(a>t0){t0=a;k=2}if(c<t1)t1=c;if(t0>t1||t1<0||t0>=bt||t0<0)continue;bt=t0;ax=k;bi=i}}
   else if((gx<0&&sx<0)||(gz<0&&sz<0)||(gx>=this.gx&&sx>0)||(gz>=this.gz&&sz>0))break;const tn=Math.min(tx,tz);if(tn>bt)break;if(tx<tz){gx+=sx;tx+=ex}else{gz+=sz;tz+=ez}}
  H.t=bt;H.b=bi>=0?C[bi][7]??-1:-1;H.nx=H.ny=H.nz=0;if(ax===0)H.nx=dx>0?-1:1;else if(ax===1)H.ny=dy>0?-1:1;else if(ax===2)H.nz=dz>0?-1:1;return ax>=0}
 los(ax,ay,az,bx,by,bz){const dx=bx-ax,dy=by-ay,dz=bz-az,l=Math.hypot(dx,dy,dz);return l<.01||!this.ray(ax,ay,az,dx/l,dy/l,dz/l,l-.05)}
 // straight-line walkability on the grid
 clear(ax,az,bx,bz,y){const l=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.ceil(l/.14));let h=y;const px=-(bz-az)/l*.3,pz=(bx-ax)/l*.3;for(let i=1;i<=n;i++){const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n,a=this.h(x,z);if(a<-50||Math.abs(a-h)>.45)return false;if(this.h(x+px,z+pz)<-50||this.h(x-px,z-pz)<-50)return false;h=a}return true}
 // capsule-ish player move with step-up. p:{x,y,z,vx,vy,vz}
 move(p,dt,r,ht){const st=.48;const ax=p.vx*dt,az=p.vz*dt,n=Math.max(1,Math.ceil(Math.hypot(ax,az)/.2));for(let i=0;i<n;i++){this.slide(p,ax/n,0,r,ht,st);this.slide(p,0,az/n,r,ht,st)}p.y+=p.vy*dt;const f=this.floor(p.x,p.z,p.y+st+.02,r*.55);if(p.vy<=0&&p.y<=f+.001||p.y<f){p.y=f;p.vy=0;p.ground=true}else if(p.vy<=0&&p.ground&&p.y-f<st){p.y=damp(p.y,f,30,dt);if(p.y-f<.01)p.y=f;p.vy=0}else p.ground=false;
  if(p.vy>0){const L=this.near(p.x,p.z);for(const i of L){const b=this.c[i];if(p.x>b[0]&&p.x<b[3]&&p.z>b[2]&&p.z<b[5]&&b[1]>p.y+1&&b[1]<p.y+ht){p.y=b[1]-ht;p.vy=0}}}}
 slide(p,dx,dz,r,ht,st){p.x+=dx;p.z+=dz;const seen=this.near(p.x,p.z);for(let k=0;k<4;k++){const L=k===0?seen:this.near(p.x+(k===1?r:k===2?-r:0),p.z+(k===3?r:-r));for(let i=0;i<L.length;i++){const b=this.c[L[i]];if(this.top[L[i]]<=p.y+st||b[1]>=p.y+ht)continue;const cx=clamp(p.x,b[0],b[3]),cz=clamp(p.z,b[2],b[5]);let ex=p.x-cx,ez=p.z-cz;const d2=ex*ex+ez*ez;if(d2>=r*r)continue;if(d2>1e-9){const d=Math.sqrt(d2),q=(r-d)/d;p.x+=ex*q;p.z+=ez*q}else{const a=[p.x-b[0],b[3]-p.x,p.z-b[2],b[5]-p.z],m=a.indexOf(Math.min(...a));if(m===0)p.x=b[0]-r;else if(m===1)p.x=b[3]+r;else if(m===2)p.z=b[2]-r;else p.z=b[5]+r}}}}
 // push a ragdoll / debris point out of boxes
 push(p,k,r){const x=p[k],y=p[k+1],z=p[k+2],L=this.near(x,z);for(let i=0;i<L.length;i++){const b=this.c[L[i]];if(b[4]<y+.02||b[1]>y||b[4]-b[1]<.1)continue;const a=x-(b[0]-r),c=b[3]+r-x,d=z-(b[2]-r),e=b[5]+r-z;if(a<=0||c<=0||d<=0||e<=0)continue;const m=Math.min(a,c,d,e);if(m>.6)continue;if(m===a)p[k]=b[0]-r;else if(m===c)p[k]=b[3]+r;else if(m===d)p[k+2]=b[2]-r;else p[k+2]=b[5]+r;return true}return false}
 // distance field towards a target (Dial's algorithm)
 field(id,x,z,now,maxAge=.35){let f=this.fields.get(id);const c=this.nearCell(x,z);if(f&&f.c>=0&&(f.c===c||now-f.t<maxAge||this.bfT===now&&now-f.t<2))return f;if(c<0)return f||null;this.bfT=now;// one map search per frame is plenty: the others wait for the next frame
  if(!f){f={d:new Uint16Array(this.NX*this.NZ),c:-1,t:0};this.fields.set(id,f)}f.c=c;f.t=now;const D=f.d,H=this.HZ,NX=this.NX,P=this.pen,S=this.SP,B=this.bk;D.fill(65535);D[c]=0;for(const b of B)b.length=0;B[0].push(c);let left=1,cur=0;const o=[1,-1,NX,-NX,NX+1,NX-1,-NX+1,-NX-1];while(left>0){const b=B[cur&127];if(!b.length){cur++;continue}const i=b.pop();left--;if(D[i]!==cur)continue;const h=H[i];for(let k=0;k<8;k++){const j=i+o[k];if(j<0||j>=D.length)continue;const hj=H[j];if(hj<-50||hj-h>.45||h-hj>.45)continue;if(k>3){const xs=k&1?-1:1,zs=k<6?NX:-NX;if(Math.abs(H[i+xs]-h)>.45||Math.abs(H[i+zs]-h)>.45||Math.abs(H[i+xs]-hj)>.45||Math.abs(H[i+zs]-hj)>.45)continue}const w=cur+(k<4?10:14)+(P[j]>>1)+S[j];if(w<D[j]){D[j]=w;B[w&127].push(j);left++}}}return f}
 nearCell(x,z){let c=this.cell(x,z);if(c>=0&&this.HZ[c]>-50)return c;let b=-1,bd=99;for(let j=-7;j<=7;j++)for(let i=-7;i<=7;i++){const q=this.cell(x+i*this.CS,z+j*this.CS);if(q>=0&&this.HZ[q]>-50){const d=i*i+j*j;if(d<bd){bd=d;b=q}}}return b}
 // the same, but only ground that is free right now
 nearH(x,z){let c=this.cell(x,z);if(c>=0&&this.H[c]>-50)return c;let b=-1,bd=99;for(let j=-8;j<=8;j++)for(let i=-8;i<=8;i++){const q=this.cell(x+i*this.CS,z+j*this.CS);if(q>=0&&this.H[q]>-50){const d=i*i+j*j;if(d<bd){bd=d;b=q}}}return b}
 // steer: a point a few cells down the gradient
 next(f,x,z,out,n=3){let c=this.nearCell(x,z);if(c<0||!f)return false;const D=f.d,NX=this.NX,H=this.HZ;let cur=D[c];if(cur===65535)return false;for(let s=0;s<n;s++){let b=-1,bd=cur;const h=H[c];for(const o of[1,-1,NX,-NX,NX+1,NX-1,-NX+1,-NX-1]){const j=c+o;if(j<0||j>=D.length)continue;if(D[j]<bd&&Math.abs(H[j]-h)<=.45){const xs=(o===NX+1||o===-NX+1||o===1)?1:(o===NX-1||o===-NX-1||o===-1)?-1:0,zs=o>1?NX:o<-1?-NX:0;if(xs&&zs){const p=H[c+xs],q=H[c+zs],e=H[j];if(Math.abs(p-h)>.45||Math.abs(q-h)>.45||Math.abs(p-e)>.45||Math.abs(q-e)>.45)continue}bd=D[j];b=j}}if(b<0)break;if(s>0&&!this.clear(x,z,this.OX+(b%NX+.5)*this.CS,this.OZ+(Math.floor(b/NX)+.5)*this.CS,H[this.nearCell(x,z)]))break;c=b;cur=bd}out[0]=this.OX+(c%NX+.5)*this.CS;out[1]=this.OZ+(Math.floor(c/NX)+.5)*this.CS;return true}
 dist(f,x,z){const c=this.nearCell(x,z);return c<0||!f?1e9:f.d[c]*.05}
}
