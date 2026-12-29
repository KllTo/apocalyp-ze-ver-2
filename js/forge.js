// Selling guns, and growing them along a path: body, element, what the element does, masterwork.
Object.assign(Game.prototype,{
 // what the pod pays: half of what went into it. The gun you were issued is worth little
 sellPrice(id){const m=this.me,w=WEP[id];if(!w||id==='pistol'||id==='knife')return 0;const b=m.paid[id];return Math.round(((b===undefined?120:b)*.5+(m.sunk[id]||0)*.5)/5)*5},
 sell(id){const m=this.me,i=m.slots.indexOf(id),v=this.sellPrice(id);if(i<0||!v||this.phase!==3)return Snd.play('deny',{v:.7});this.scrip+=v;m.slots[i]=null;if(m.slots[2]===null&&m.slots[3]){m.slots[2]=m.slots[3];m.slots[3]=null}delete m.st[id];delete m.lv[id];delete m.up[id];delete m.paid[id];delete m.sunk[id];m.rel=null;if(id==='magnum'||id==='dart'||WEP[id].slot===1){m.slots[1]='pistol';if(!m.st.pistol)m.give('pistol')}m.cur=m.slots[2]?2:1;m.w=m.slots[m.cur];m.eq=0;Snd.play('buy',{v:.9,r:.8});this.ui.toast('Sold for '+v+' scrip',1.6);this.ui.shop()},
 // tier t (0..3), option k (1..4). A choice already made can be changed for part of its price
 forgePrice(id,t){const l=this.me.lv[id]||0;const b=Math.max(300,(WEP[id].cost||350)*.5);if(t<l)return Math.round(b*.45/10)*10;return Math.round(b*[1,1.35,1.6,1.9][t]/10)*10},
 forge(id,t,k){const m=this.me,l=m.lv[id]||0,u=m.up[id]||(m.up[id]={b:0,e:0,m:0}),c=this.forgePrice(id,t);if(!m.slots.includes(id)||this.scrip<c||t>l||t>3)return Snd.play('deny',{v:.7});const key=['b','e','m'][t];if(t<l&&(t===3||u[key]===k))return;
  this.scrip-=c;m.sunk[id]=(m.sunk[id]||0)+c;if(t<3)u[key]=k;if(t===1&&t<l)u.m=u.m||1;if(t===l)m.lv[id]=l+1;const s=m.st[id],w=WEP[id];if(w.mag){s.mag=m.magMax(id);s.res=Math.max(s.res,Math.round(m.resMax(id)*.6))}Snd.play('buy',{v:.9});if(t===1){const E=ELEM[k];this.fx.sparks(m.x+Math.sin(m.yaw)*.5,m.y+1.2,m.z+Math.cos(m.yaw)*.5,0,1,0,10,E.rgb)}this.ui.shop()}
});
Object.assign(Me.prototype,{
 el(id){const u=this.up&&this.up[id];return u&&u.e?ELEM[u.e]:null},
 // one byte for the others: which element glows in this player's hands
 elNet(){const u=this.up&&this.up[this.w];return u?u.e|(u.m<<3)|((this.lv[this.w]||0)>3?32:0):0},
 // adds the gun's element to a hit that is about to be sent
 temper(z,w,d,e,o,x,y,zz,dir){const id=w.id,u=id&&this.up[id];if(!u||!u.e||o.noel)return;const G=this.G,fx=G.fx,E=ELEM[u.e],k=(this.lv[id]||0)>3?1.4:1,base=Math.min(260,w.d*(w.pel||1)),sh=1/(w.pel?Math.min(3,w.pel):1),D=z.D;
  if(u.e===1){e.burn=Math.max(e.burn||0,2.8*(1+this.mod('burnT')));e.bd=Math.max(e.bd||0,(13+.17*base)*k*this.dmgMul(w)*(1+this.mod('burnD')));if(u.m)e.mf=u.m}
  else if(u.e===2){e.frz=(e.frz||0)+clamp(w.d/150,.06,.95)*k*(w.pel?.5:1)*(1+this.mod('frz'));if(u.m)e.mf=2+u.m}
  else if(u.e===3){if(u.m===2)e.stum*=1.35;if(!(this.arcT>G.time)){this.arcT=G.time+.26;const n=u.m===1?5:2,rg=u.m===1?6.8:4.6,q=clamp(base*.42,14,150)*k*this.dmgMul(w),seen=new Set([z]);let a=[x,y,zz],c=z;for(let i=0;i<n;i++){let b=null,bd=rg;for(const s of G.zeds.values()){if(s.dead||s.hidden||seen.has(s))continue;const l=Math.hypot(s.x-c.x,s.z-c.z);if(l<bd&&Math.abs(s.y-c.y)<2.5){bd=l;b=s}}if(!b)break;seen.add(b);const p=[b.x+rand(-.12,.12),b.y+b.g.top*rand(.45,.8),b.z+rand(-.12,.12)];fx.bolt(a[0],a[1],a[2],p[0],p[1],p[2],[.75,.6,1.3],.10,.12);this.dealt(b,q*(1-.09*i),{t:'shock',hm:1,fo:0,d:q},'torso',1,1,dir,{dot:1,noel:1,stum:u.m===2?3.2:.8,x:p[0],y:p[1],z:p[2]});a=p;c=b}fx.flash(x,y,zz,4.5,3.2,2.6,7,.08)}if(u.m)e.mf=4+u.m}
  else{e.poi=Math.max(e.poi||0,3.4*k);if(u.m)e.mf=6+u.m;if(u.m===2){this.leechAcc+=d*.035;if(this.leechAcc>=1){this.hp=Math.min(this.maxHp,this.hp+Math.min(8,Math.floor(this.leechAcc)));this.leechAcc%=1}}}
  // the element shows where it lands
  if(!o.dot&&Math.random()<(w.pel?.35:.8)*fx.k){const c=E.rgb;if(u.e===2)fx.add(x,y,zz,-dir[0]*.6,.3,-dir[2]*.6,rand(.35,.7),rand(.08,.16),.5,.7,.9,1,.45,1+irand(2),.3,.5,.1,2);else fx.add(x,y,zz,-dir[0]*.5,.4,-dir[2]*.5,.16,rand(.07,.13),.9,c[0]*2.4,c[1]*2.4,c[2]*2.4,.8,u.e===1?3:0,1,0,0,0);if(Math.random()<.4)fx.sparks(x,y,zz,-dir[0],.4,-dir[2],2,c)}}
});
// what an element leaves behind when it kills (host)
Game.prototype.elDeath=function(z,slot){const f=z.mf;if(!f||this.time-z.mfT>4.5||z.D.tier>2)return;z.mf=0;const x=z.x,y=z.y,q=z.z,k=1+.06*this.wave,P=v=>+v.toFixed(1);if(f===1&&z.burnT>0)this.radial(x,y+1,q,3.2,34*k,'fire',slot,z,4);else if(f===2&&z.burnT>0){this.ev(['bx',P(x),P(y+.8),P(q),2.3]);this.radial(x,y+1,q,2.9,115*k,'fire',slot,z,3,{stum:2.6})}else if(f===3&&z.frz>.45){this.ev(['sh',P(x),P(y+1),P(q)]);this.radial(x,y+1,q,3,105*k,'cold',slot,z,0,{frz:1.5,stum:2})}else if(f===7&&z.poison>0)this.ev(['pz',P(x),P(y),P(q),slot])};

// shells burst with their element: the look everywhere, the harm on the host
Game.prototype.elBurst=function(p,r,d){const e=p.el&7,m=p.el>>3&3,E=ELEM[e];if(!E)return;const fx=this.fx,k=p.el&32?1.4:1,mf=m?(e-1)*2+m:0;if(e===2)fx.boom(p.x,p.y,p.z,r*.8,'cold');else if(e===3)for(let i=0;i<7;i++){const a=rand(6.28),l=rand(.6,1)*r;fx.bolt(p.x,p.y+.2,p.z,p.x+Math.cos(a)*l,p.y+rand(-.3,1),p.z+Math.sin(a)*l,[.75,.6,1.3],.11,.16)}else if(e===4)fx.boom(p.x,p.y,p.z,r*.7,'bio');else fx.boom(p.x,p.y,p.z,r*.8,'fire');if(this.isHost)this.radial(p.x,p.y+.1,p.z,r*1.15,d*.28*k,E.t,p.slot,null,e===1?4:0,{stum:e===3?4:1.5,frz:e===2?2.2*k:0,poi:e===4?4*k:0,mf})};
