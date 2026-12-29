// Blood on the plant: pools that spread where bodies lie, what hits the walls, what drips from the ceiling, and who walks through it.
// A pool is one thing that grows, not a pile of splashes: more blood in the same place costs nothing extra to draw.
const PLT=[10,11],PVMAX=7.5;
Object.assign(Fx.prototype,{
 poolsOff(){for(const p of this.pools)this.R.pool(p.i*2,0,-50,0,.1,0,10,0,0),this.R.pool(p.i*2+1,0,-50,0,.1,0,10,0,0);this.pools.length=0;this.leaks.length=0;this.seeds=null},
 // v is roughly litres. Small amounts only count when there is already a pool to join
 bleed(x,y,z,v,bile=0){if(!(v>0))return;const f=this.w.floor(x,z,y+.3);if(f<-2)return;bile=bile?1:0;let b=null,bd=1e9;for(const p of this.pools){if(p.b!==bile||Math.abs(p.y-f)>.10)continue;const d=Math.hypot(p.x-x,p.z-z);if(d<p.t*.8+.24&&d<bd){bd=d;b=p}}
  const now=this.R.time;if(b){const o=b.v;b.v=Math.min(PVMAX,b.v+v);const k=Math.min(.25,v/(b.v+.4)),nx=b.x+(x-b.x)*k,nz=b.z+(z-b.z)*k;if(Math.abs(this.w.floor(nx,nz,f+.2)-f)<.02){b.x=nx;b.z=nz}b.t=this.poolR(b.v);b.f=now;if(b.v>o)b.go=1;return}
  // drops in the same place add up until they are worth a pool
  if(v<.2){const L=this.seeds||(this.seeds=[]);let s=L.find(s=>s.b===bile&&Math.abs(s.y-f)<.1&&Math.hypot(s.x-x,s.z-z)<.7&&now-s.t<14);if(!s){s={x,z,y:f,v:0,b:bile,t:now};L.push(s);if(L.length>10)L.shift()}s.v+=v;s.t=now;if(s.v<.24)return;L.splice(L.indexOf(s),1);v=s.v;x=s.x;z=s.z}
  let i=-1;if(this.pools.length<this.maxP)for(i=0;i<this.maxP;i++)if(!this.pools.some(p=>p.i===i))break;if(i<0){// the one nobody will miss: far away, small, old
   let w=-1e9;const E=this.R.eye;for(const p of this.pools){const d=Math.hypot(p.x-E[0],p.z-E[2]),s=(this.R.visible(p.x,p.y,p.z,p.r)?0:30)+d+(now-p.f)*.15-p.v*2;if(s>w){w=s;b=p}}this.pools.splice(this.pools.indexOf(b),1);i=b.i}
  this.pools.push({i,x,y:f,z,v,r:.05,t:this.poolR(v),b:bile,f:now,go:1,a:rand(6.28),k:irand(2),u:rand(6.28),w:rand(.38,.62)})},
 poolR(v){return .66*Math.sqrt(v)},
 stepPools(dt){const R=this.R;for(const p of this.pools){if(!p.go)continue;const d=p.t-p.r;if(d>.002)p.r+=Math.min(d,Math.max(.035,d*.55)*dt*Math.min(1,.4+p.r*2.2));else p.go=0;const o=p.r*.62*sat(p.v*.5),s=p.r*p.w*2*.62,x=p.x+Math.cos(p.u)*o,z=p.z+Math.sin(p.u)*o;R.pool(p.i*2,p.x,p.y,p.z,p.r,p.a,PLT[p.k],1,p.f-.3,p.b);R.pool(p.i*2+1,x,p.y,z,s,p.a+2.2,PLT[1-p.k],.95,p.f-.3,p.b)}
  // what stuck to the ceiling comes down again, drop by drop
  for(let i=this.leaks.length;i-->0;){const l=this.leaks[i];if((l.t-=dt)>0)continue;l.t=rand(.25,.9)+l.k*.25;l.k++;if(l.k>9){this.leaks.splice(i,1);continue}const C=l.b?[.14,.16,.02]:[.125,.004,.0032];this.add(l.x+rand(-.12,.12),l.y-.05,l.z+rand(-.12,.12),0,-.2,0,1.6,rand(.005,.010),0,C[0],C[1],C[2],1,15,0,.9,9.5,0,1);const f=this.w.floor(l.x,l.z,l.y-.2);if(f>-2)R.splat(l.x+rand(-.14,.14),f,l.z+rand(-.14,.14),rand(-1,1),0,rand(-1,1),0,1,0,rand(.07,.15),rand(.07,.15),.10,irand(4),1,l.b,Math.sqrt(Math.max(0,l.y-f)/4.75))}},
 inPool(x,y,z){for(const p of this.pools)if(Math.abs(p.y-y)<.2&&Math.hypot(p.x-x,p.z-z)<p.r*.8)return p;return null},
 // a foot comes down: if it was in a pool it leaves marks for the next few steps
 tread(o,x,y,z,yaw,side,s=1){if(this.R.q<1&&this.R.lite)return false;const p=this.inPool(x,y,z);if(p&&p.r>.22){o.wetN=7;o.wetB=p.b;return true}if(o.wetN>0){const k=o.wetN--/7,a=yaw+rand(-.12,.12),sx=Math.sin(a),cz=Math.cos(a);const f=this.w.floor(x,z,y+.3);if(f>-2)this.R.splat(x+cz*side*.10*s,f,z-sx*side*.10*s,sx,0,cz,0,1,0,.15*s,.062*s,.08,4+irand(4),.35+.6*k,o.wetB,0)}return false},
 // somebody was thrown against a wall
 wallHit(x,y,z,dx,dz,q){const b=q&&q.bile?1:0,ox=x-dx*.3,oz=z-dz*.3,w=this.w;Snd.play('land',{x,y,z,v:1,r:.75,gap:.05});Snd.play('flesh2',{x,y,z,v:.7,r:.8,gap:.05});this.smoke(ox,y,oz,2,.3,.45,.25);for(let i=0;i<3;i++)this.spray(ox,y+rand(-.2,.2),oz,dx+rand(-.35,.35),rand(-.5,.25),dz+rand(-.35,.35),rand(.30,.55),b,1.6,9);if(w.ray(ox,y,oz,dx,0,dz,1.4)&&Math.abs(w.hit.ny)<.3){const h=w.hit;this.R.splat(ox+dx*h.t,y-.1,oz+dz*h.t,0,1,0,h.nx,h.ny,h.nz,rand(.42,.6),rand(.36,.5),.14,14,1,b);this.R.splat(ox+dx*h.t,y-.75,oz+dz*h.t,0,-1,0,h.nx,h.ny,h.nz,rand(.5,.8),.26,.12,8+irand(2),1,b,.35)}}
});
