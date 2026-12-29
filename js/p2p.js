// Co-op without a game server: browsers talk to each other directly over WebRTC data channels.
// Four ways to reach a friend, tried by themselves in this order:
//   1. direct, once a STUN server has told both sides their public address
//   2. through a TURN relay, for strict routers and mobile networks that let nothing in from outside
//   3. through the backup lane: encrypted packets over an ordinary secure web connection
//   4. through a third player who can reach both
// A small public matchmaking server (PeerJS cloud) only introduces players to each other.
// To run your own (npm i -g peer; peerjs --port 9000), change `broker` below. This file mimics the room object net.js expects.
const P2P={
 broker:{host:'0.peerjs.com',port:443,path:'/',key:'peerjs',secure:true},
 ice:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:3478']},{urls:'stun:stun.cloudflare.com:3478'}],
 // YOUR OWN RELAY (recommended if you play a lot): paste the address that hands out your relay login, for example
 // 'https://YOURAPP.metered.live/api/v1/turn/credentials?apiKey=YOURKEY' (free account at metered.ca, 20 GB a month). See README.md
 own:'',
 // Open Relay by Metered: a free relay shared by everybody. The secret is published on their website, it is not a password of ours
 open:{urls:['turn:staticauth.openrelay.metered.ca:80','turn:staticauth.openrelay.metered.ca:443?transport=tcp','turns:staticauth.openrelay.metered.ca:443?transport=tcp'],secret:'openrelayprojectsecret'},
 // backup lane: any MQTT 5 server with secure WebSockets. This one is a free public test server, so it only gets used when nothing else works
 lanes:[{url:'wss://broker.emqx.io:8084/mqtt',hz:8}],
 only:(/[?&]net=(direct|relay|backup)\b/.exec(location.search)||[])[1]||'',relays:[],
 ok:()=>typeof RTCPeerConnection==='function'&&typeof WebSocket==='function',
 // relay logins are made when a match opens: they expire after two days
 async prep(){const L=[];await Promise.all([this.own?this.fetchOwn().then(v=>L.unshift(...v)).catch(()=>{}):0,this.open?this.login(this.open).then(v=>L.push(v)).catch(()=>{}):0]);this.relays=L;return L},
 async fetchOwn(){const c=new AbortController(),t=setTimeout(()=>c.abort(),4500);try{const r=await fetch(this.own,{signal:c.signal}),j=await r.json(),a=Array.isArray(j)?j:j&&j.iceServers;return(Array.isArray(a)?a:a?[a]:[]).filter(v=>v&&v.urls).slice(0,6)}finally{clearTimeout(t)}},
 async login(o){const u=String(Math.floor(Date.now()/1000)+172800),E=new TextEncoder(),k=await crypto.subtle.importKey('raw',E.encode(o.secret),{name:'HMAC',hash:'SHA-1'},false,['sign']),g=new Uint8Array(await crypto.subtle.sign('HMAC',k,E.encode(u)));return{urls:o.urls,username:u,credential:btoa(String.fromCharCode(...g))}},
 conf(){return{iceServers:this.only==='direct'?this.ice:[...this.ice,...this.relays],iceTransportPolicy:this.only==='relay'?'relay':'all'}},
 // what works from this computer: for the button under Join a match
 async check(say){const out={match:null,direct:null,strict:null,relay:null,own:!!this.own,lane:null,ms:0},t=ms=>new Promise(r=>setTimeout(r,ms));say(out);await this.prep();
  const m=new Promise(res=>{const b=this.broker;let w;const k=setTimeout(()=>res(false),8000);try{w=new WebSocket((b.secure?'wss://':'ws://')+b.host+':'+b.port+b.path+'peerjs?key='+b.key+'&id=apzcheck-'+rid(10)+'&token='+rid(8)+'&version=1.5.4');w.onmessage=()=>{clearTimeout(k);res(true);w.close()};w.onerror=()=>{clearTimeout(k);res(false)}}catch(e){clearTimeout(k);res(false)}}).then(v=>{out.match=v;say(out)});
  const g=(async()=>{const pc=new RTCPeerConnection({iceServers:[...this.ice,...this.relays]}),ports=new Map();let end;const done=new Promise(r=>end=r);pc.createDataChannel('c');pc.onicecandidate=e=>{const c=e.candidate;if(!c||!c.candidate){if(!c)end();return}const ty=(/ typ (\w+)/.exec(c.candidate)||[])[1],p=c.candidate.split(' ');if(ty==='srflx'&&!/:/.test(p[4])){out.direct=true;const ra=(/ raddr (\S+) rport (\d+)/.exec(c.candidate)||[]).slice(1).join('/');const S=ports.get(ra)||new Set();S.add(p[5]);ports.set(ra,S);if(S.size>1)out.strict=true}else if(ty==='srflx')out.direct=true;if(ty==='relay')out.relay=true;say(out)};await pc.setLocalDescription(await pc.createOffer());await Promise.race([done,t(9000)]);out.direct=!!out.direct;out.strict=!!out.strict;out.relay=!!out.relay;pc.close();say(out)})().catch(()=>{out.direct=out.relay=false;say(out)});
  const l=(async()=>{const L=new Lane('check'+rid(8),true),t0=performance.now();let ms=0;L.onmsg=()=>{ms=ms||performance.now()-L.t1};L.start();for(let i=0;i<80&&!ms;i++){await t(100);if(L.up()&&!L.t1){L.t1=performance.now();L.send('{"p":"check0","n":1}')}}out.lane=ms>0;out.ms=Math.round(ms);L.stop();say(out)})().catch(()=>{out.lane=false;say(out)});
  await Promise.all([m,g,l]);out.done=true;say(out);return out},
 lobby(){return{presence:()=>Promise.resolve(),onPeers(){return()=>{}},join:async(name,host)=>{const m=new Mesh(name);await m.start(host);return m}}}};
// ---- the backup lane. A tiny MQTT 5 client: everybody of one match listens on one channel, whose name and key both come from the match code
class Lane{
 constructor(name,echo){this.name=name;this.echo=!!echo;this.ws=null;this.on=false;this.ok=false;this.i=0;this.fail=0;this.wait=900;this.hz=8;this.onmsg=null;this.key=null;this.pid=rid(10);this.rx=0;this.q=Promise.resolve()}
 up(){return this.ok&&!!this.ws&&this.ws.readyState===1}
 start(){if(this.on||!P2P.lanes.length||typeof crypto!=='object'||!crypto.subtle)return;this.on=true;const E=new TextEncoder();(async()=>{const h=new Uint8Array(await crypto.subtle.digest('SHA-256',E.encode('apocalypze-lane-'+this.name)));this.topic='apzl4/'+[...h.slice(0,10)].map(b=>b.toString(16).padStart(2,'0')).join('');const b=await crypto.subtle.importKey('raw',E.encode('lane key '+this.name),'PBKDF2',false,['deriveKey']);this.key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:E.encode('apocalypze'),iterations:60000,hash:'SHA-256'},b,{name:'AES-GCM',length:128},false,['encrypt','decrypt']);this.dial()})().catch(()=>{this.on=false})}
 stop(){this.on=false;this.ok=false;clearTimeout(this.tm);clearInterval(this.pg);const w=this.ws;this.ws=null;if(w)try{w.readyState===1&&w.send(new Uint8Array([0xE0,0]));w.close()}catch(e){}}
 str(s){const b=new TextEncoder().encode(s);return[b.length>>8,b.length&255,...b]}
 pack(h,body){const o=[h];let n=body.length;do{let d=n%128;n=n>>7;o.push(n?d|128:d)}while(n);const u=new Uint8Array(o.length+body.length);u.set(o);u.set(body,o.length);return u}
 dial(){if(!this.on)return;const L=P2P.lanes[this.i%P2P.lanes.length];this.hz=L.hz||8;let w;const lost=()=>{if(this.ws!==w)return;this.ws=null;this.ok=false;clearInterval(this.pg);if(!this.on)return;if(++this.fail%2===0)this.i++;this.wait=Math.min(12000,this.wait*1.7);this.tm=setTimeout(()=>this.dial(),this.wait)};
  try{w=this.ws=new WebSocket(L.url,'mqtt')}catch(e){this.ws=w=null;return lost()}w.binaryType='arraybuffer';const k=setTimeout(()=>{if(!this.ok&&this.ws===w){try{w.close()}catch(e){}lost()}},9000);
  w.onopen=()=>{w.send(this.pack(0x10,[...this.str('MQTT'),5,2,0,90,0,...this.str('apz'+this.pid+rid(4)),]))};w.onclose=w.onerror=()=>{clearTimeout(k);lost()};
  let buf=new Uint8Array(0);w.onmessage=e=>{const a=new Uint8Array(e.data);if(buf.length){const t=new Uint8Array(buf.length+a.length);t.set(buf);t.set(a,buf.length);buf=t}else buf=a;for(;;){if(buf.length<2)return;let n=0,m=1,i=1,b;do{if(i>=buf.length)return;b=buf[i++];n+=(b&127)*m;m*=128}while(b&128&&i<5);if(buf.length<i+n)return;const ty=buf[0]>>4,p=buf.subarray(i,i+n);buf=buf.slice(i+n);
    if(ty===2){if(p[1]!==0){try{w.close()}catch(x){}return}w.send(this.pack(0x82,[0,1,0,...this.str(this.topic+'/+'),this.echo?0:4]))}
    else if(ty===9){clearTimeout(k);this.ok=true;this.fail=0;this.wait=900;clearInterval(this.pg);this.pg=setInterval(()=>{if(w.readyState===1)w.send(new Uint8Array([0xC0,0]))},18000)}
    else if(ty===3){const tl=p[0]<<8|p[1];let o=2+tl;const pl=p[o];o+=1+pl;const from=new TextDecoder().decode(p.subarray(2,2+tl)).split('/').pop();if(from!==this.pid||this.echo)this.open(p.slice(o))}}}}
 // one after the other, so packets keep their order
 open(u){if(u.length<30||u.length>9000)return;this.q=this.q.then(()=>crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12)},this.key,u.subarray(12))).then(b=>{this.rx=performance.now();this.onmsg&&this.onmsg(new TextDecoder().decode(b))}).catch(()=>{})}
 send(s){if(!this.up()||this.ws.bufferedAmount>48000)return false;const iv=crypto.getRandomValues(new Uint8Array(12)),w=this.ws;crypto.subtle.encrypt({name:'AES-GCM',iv},this.key,new TextEncoder().encode(s)).then(c=>{if(this.ws!==w||w.readyState!==1)return;const t=this.str(this.topic+'/'+this.pid),d=new Uint8Array(c),b=new Uint8Array(t.length+13+d.length);b.set(t);b[t.length]=0;b.set(iv,t.length+1);b.set(d,t.length+13);w.send(this.pack(0x30,b))}).catch(()=>{});return true}
}
const SLOTS=8,rid=n=>{let s='';while(s.length<n)s+=Math.random().toString(36).slice(2);return s.slice(0,n)};
class Mesh{
 constructor(name){this.pre='apocalypze1-'+name.replace(/[^a-z0-9-]/g,'')+'-';this.pid=rid(6);this.tok=rid(12);this.slot=-1;this.links=new Map();this.far=new Map();this.gone=new Set();this.wants=new Map();this.ringT=0;this.hs=[];this.ch=[];this.n=0;this.on=true;this.conn=true;this.ws=null;this.wsT=0;this.wait=1000;this.met=false;this.lane=new Lane(name.toLowerCase());this.LL={s:98,lane:1,open:false,sees:[],seats:[]};this.lane.onmsg=m=>{if(this.on){this.LL.rx=this.now();this.take(this.LL,m)}};this.laneT=0;this.got={};this.exists=false;this.meP={peer:this.pid,sameTab:true,kind:'viewer',presence:{}}}
 now(){return performance.now()}
 // ---- matchmaking: every player holds one of eight numbered seats under the match code
 async start(host){this.host=!!host;let e=null;this.lane.start();await P2P.prep();const taken=[];for(let s=0;s<SLOTS;s++){const r=await this.claim(s);if(r==='ok'){this.slot=s;break}if(r!=='taken'){e=r;break}if(host){e='in_use';break}this.exists=true;taken.push(s)}
  // the matchmaking server is out of reach, but the backup lane works: meet there
  if(this.slot<0&&(e==='network'||e==='limit')){for(let i=0;i<30&&!this.lane.up();i++)await new Promise(r=>setTimeout(r,200));if(this.lane.up()){this.slot=50+Math.floor(Math.random()*40);this.wsT=this.now();this.wait=6000}}
  if(this.slot<0){this.lane.stop();this.on=false;const x=new Error(e||'full');x.code=e||'full';throw x}
  this.t0=this.now();this.ring(host?[]:taken);this.tm=setInterval(()=>this.tick(),400);this.bye_=()=>this.leave();addEventListener('pagehide',this.bye_)}
 claim(s){return new Promise(res=>{const b=P2P.broker;let w,done=false,t=0,soft=0;const end=r=>{if(done)return;done=true;clearTimeout(t);clearTimeout(soft);if(r!=='ok')try{w&&w.close()}catch(e){}res(r)};t=setTimeout(()=>end('network'),9000);
  try{w=new WebSocket((b.secure?'wss://':'ws://')+b.host+':'+b.port+b.path+'peerjs?key='+b.key+'&id='+this.pre+s+'&token='+this.tok+'&version=1.5.4')}catch(e){end('network');return}
  const ok=()=>{if(done)return;this.ws=w;this.wsT=this.now();this.wait=1000;end('ok')};
  // coming back with the same ticket gets no greeting, only silence instead of a refusal
  w.onopen=()=>{if(s===this.slot)soft=setTimeout(ok,1500)};
  w.onmessage=m=>{let d;try{d=JSON.parse(m.data)}catch(e){return}if(d.type==='OPEN')ok();else if(d.type==='ID-TAKEN')end('taken');else if(d.type==='ERROR')end(/limit/i.test(JSON.stringify(d.payload||''))?'limit':'network');else if(done&&this.ws===w)this.signal(d)};
  w.onclose=w.onerror=()=>{end('network');if(this.ws===w){this.ws=null;this.wsT=this.now()}}})}
 up(){return!!this.ws&&this.ws.readyState===1}
 // only genuine PeerJS-style offers, answers and candidates: the public server drops anything else
 sig(type,s,p){if(!this.up())return false;try{this.ws.send(JSON.stringify({type,dst:this.pre+s,payload:p}));return true}catch(e){return false}}
 async back(){if(this.busy||!this.on)return;this.busy=true;try{let r=this.slot<SLOTS?await this.claim(this.slot):'taken';if(r==='taken'){this.tok=rid(12);for(let s=0;s<SLOTS&&this.on;s++){r=await this.claim(s);if(r==='ok'){this.slot=s;break}if(r!=='taken')break}}if(r==='ok')this.ring([]);else{if(this.slot>=SLOTS)this.wait=15000;this.wait=Math.min(this.slot<SLOTS?6000:30000,this.wait*1.6);this.wsT=this.now()}}finally{this.busy=false}if(!this.on&&this.ws)try{this.ws.close()}catch(e){}}
 // call the seats that were taken when we came in. If the first seat was free, the match may live on in later ones
 ring(known){this.ringT=this.now();if(P2P.only==='backup')return;for(const s of known)this.offer(s,true);if(!known.length&&!this.host)for(let s=0;s<6;s++)if(s!==this.slot&&!this.links.has(s))this.offer(s,false)}
 fresh(l){return!!(l&&l.open&&this.now()-l.rx<1200)}
 // ---- introductions. If two players call each other at once, the call from the higher seat counts
 signal(d){const x=d.payload,src=d.src;if(!this.on||P2P.only==='backup'||typeof src!=='string'||!src.startsWith(this.pre))return;const s=+src.slice(this.pre.length);if(!(s>=0&&s<SLOTS)||s===this.slot)return;const l=this.links.get(s);
  if(d.type==='EXPIRE'||d.type==='LEAVE'){if(l&&!l.open&&!l.set&&!l.known){this.cut(l);this.links.delete(s)}return}if(!x||typeof x!=='object')return;this.exists=true;
  if(d.type==='OFFER'&&x.sdp){if(l&&!l.open&&l.mine&&!l.set&&this.slot>s&&this.now()-l.t<4000)return;this.answer(s,x)}
  else if(d.type==='ANSWER'&&x.sdp&&l&&l.g===x.connectionId&&!l.set){l.set=true;l.pc.setRemoteDescription(x.sdp).then(()=>this.drain(l)).catch(()=>this.cut(l))}
  else if(d.type==='CANDIDATE'&&x.candidate&&l&&l.g===x.connectionId){l.ice.push(x.candidate);if(l.ready)this.drain(l)}}
 drain(l){l.ready=true;for(const c of l.ice.splice(0))l.pc.addIceCandidate(c).catch(()=>{})}
 link(s,g,mine,known){const o=this.links.get(s);if(o)this.cut(o);const pc=new RTCPeerConnection(P2P.conf()),t=this.now(),l={s,pid:null,g,mine,known,pc,ice:[],t,t0:o&&!o.open0?o.t0:t,seen:o?o.seen:0,rx:0,open:false,sees:[],seats:[],tries:o&&!o.open0?o.tries+1:0};this.links.set(s,l);pc.onicecandidate=e=>{const ty=e.candidate&&(/ typ (\w+)/.exec(e.candidate.candidate)||[])[1];if(ty)this.got[ty]=1;if(e.candidate&&e.candidate.candidate&&this.links.get(s)===l)this.sig('CANDIDATE',s,{candidate:e.candidate.toJSON(),type:'data',connectionId:g})};pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed')this.cut(l)};
  // late data is useless in a shooter: no ordering, no resending. net.js repeats what matters until it is confirmed
  const dc=l.dc=pc.createDataChannel('g',{negotiated:true,id:1,ordered:false,maxRetransmits:0});dc.onopen=()=>{if(this.links.get(s)!==l)return;l.open=l.open0=l.known=true;l.rx=l.seen=this.now();this.met=true;if(this.last)this.put(l,this.last)};dc.onmessage=e=>{l.rx=l.seen=this.now();if(this.links.get(s)===l&&typeof e.data==='string')this.take(l,e.data)};
  // a closed channel means the other page is gone (a lost network never closes it), unless a new offer follows at once
  dc.onclose=()=>{l.open=false;if(!l.cut)setTimeout(()=>{const o=this.far.get(l.pid);if(!this.on||this.links.get(s)!==l||o&&this.now()-o.rx<1200)return;this.cut(l);this.links.delete(s);if(!this.links.size)this.met=false;if(o){this.far.delete(l.pid);this.tell([o])}},1500)};return l}
 async offer(s,known){if(!this.up()||this.slot>=SLOTS||P2P.only==='backup')return;const l=this.link(s,'dc_'+rid(10),true,known);try{await l.pc.setLocalDescription(await l.pc.createOffer());const d=l.pc.localDescription;this.sig('OFFER',s,{sdp:{type:d.type,sdp:d.sdp},type:'data',connectionId:l.g,label:l.g,reliable:false,serialization:'raw',browser:'chrome'})}catch(e){this.cut(l)}}
 async answer(s,x){const l=this.link(s,x.connectionId,false,true);l.set=true;try{await l.pc.setRemoteDescription(x.sdp);await l.pc.setLocalDescription(await l.pc.createAnswer());const d=l.pc.localDescription;this.sig('ANSWER',s,{sdp:{type:d.type,sdp:d.sdp},type:'data',connectionId:l.g,browser:'chrome'});this.drain(l)}catch(e){this.cut(l)}}
 cut(l){l.open=false;l.cut=true;try{l.dc.onmessage=null;l.pc.close()}catch(e){}}
 put(l,s){if(l.open&&l.dc.readyState==='open'&&l.dc.bufferedAmount<65536)try{l.dc.send(s)}catch(e){}}
 // ---- game packets: newest wins. Two players who cannot reach each other are bridged by whoever reaches both
 take(l,raw){if(P2P.only==='backup'&&!l.lane)return;const relayed=raw[0]==='~';if(relayed)raw=raw.slice(1);let m;try{m=JSON.parse(raw)}catch(e){return}const id=m&&m.p;if(typeof id!=='string'||!/^[a-z0-9]{6}$/.test(id)||id===this.pid||!(m.n>0))return;if(l.lane){if(m.n<=(this.far.get(id)||{n:0}).n&&this.reach(id))return;this.met=true}else if(!relayed){l.pid=id;if(Array.isArray(m.s)){l.sees=m.s.map(q=>q&&q[1]);l.seats=m.s.map(q=>q&&q[0])}}if(this.gone.has(id))return;let o=this.far.get(id);if(!o){if(m.b||this.far.size>SLOTS)return;o={peer:id,sameTab:false,kind:'viewer',presence:{},n:0,rx:0};this.far.set(id,o)}if(l.lane&&!relayed){o.lane=this.now();o.lsees=Array.isArray(m.s)?m.s.map(q=>q&&q[1]):[]}if(m.n<=o.n)return;o.n=m.n;o.rx=this.now();o.via=l.lane?99:relayed?l.s+1:0;
  for(const k of this.links.values())if(k!==l&&k.open&&k.pid&&k.pid!==id&&!k.sees.includes(id))this.put(k,'~'+raw);
  // somebody on the backup lane cannot hear this player: pass the packet on, at the lane's own pace
  if(!l.lane&&!relayed&&this.lane.up()){let f=false;for(const p of this.far.values())if(p!==o&&p.lane&&o.rx-p.lane<3000&&!this.reach(p.peer)&&!p.lsees.includes(id))f=true;if(f&&(m.b||o.rx-(o.fw||0)>1000/this.lane.hz-20)){o.fw=o.rx;this.lane.send('~'+raw)}}
  if(m.b){this.far.delete(id);this.gone.add(id);for(const[s,k]of this.links)if(k.pid===id){this.cut(k);this.links.delete(s)}if(!this.links.size)this.met=false;this.tell([o]);return}
  if(m.d&&typeof m.d==='object'){o.presence=m.d;this.tell([])}}
 // is there a working direct (or relayed WebRTC) line to this player?
 reach(id){for(const l of this.links.values())if(l.pid===id&&this.fresh(l))return true;return false}
 // the lane carries my packets only while somebody needs it
 laneNeed(t){if(!this.lane.on)return false;if(P2P.only==='backup')return true;if(P2P.only)return false;for(const o of this.far.values())if(o.lane&&t-o.lane<4000&&!this.reach(o.peer))return true;let live=false;for(const l of this.links.values())if(this.fresh(l))live=true;return!live&&(this.host||this.met?t-(this.quiet||t)>2500:t-this.t0>3500)}
 tell(left){const c={peers:this.peers(),joined:[],updated:[],left};for(const h of this.hs.slice())try{h(c)}catch(e){console.error(e)}}
 setConn(v){if(v===this.conn)return;this.conn=v;if(!v){this.lostAt=this.now();this.okAt=0}for(const h of this.ch.slice())h(v)}
 tick(){if(!this.on)return;const t=this.now();if(this.up()){if(t-(this.hb||0)>5000){this.hb=t;try{this.ws.send('{"type":"HEARTBEAT"}')}catch(e){}}}else if(!this.busy&&t-this.wsT>this.wait)this.back();
  if(t-(this.stT||0)>2500){this.stT=t;for(const l of this.links.values())if(this.fresh(l))this.look(l)}
  let live=false;for(const o of this.far.values())if(o.lane&&t-o.lane<3200)live=true;const heard=new Set();for(const[s,l]of this.links){if(this.fresh(l)){live=true;for(const k of l.seats)if(k>=0&&k<SLOTS&&k!==this.slot)heard.add(k);continue}const age=t-l.t;
   if(l.seen?t-l.seen>60000:t-l.t0>(l.known?45000:6500)){this.cut(l);this.links.delete(s);this.wants.set(s,t+30000);if(!this.links.size)this.met=false;continue}
   // a slow handshake that is under way gets twelve seconds before anyone calls again
   if((!l.open||t-l.rx>4000)&&age>(this.slot>s?4500:8000)*(1+Math.min(l.tries,4)*.7)&&!(l.set&&!l.open0&&!l.cut&&age<12000)&&(l.known||l.seen))this.offer(s,true)}
  for(const s of heard)if(!this.links.has(s)){const w=this.wants.get(s)||t;this.wants.set(s,w);if(t-w>=(this.slot>s?0:4000)){this.wants.delete(s);this.offer(s,true)}}
  if(!this.met&&!this.links.size&&!this.host&&t-this.t0<14000&&t-this.ringT>3000)this.ring([]);
  for(const[id,o]of this.far)if(t-o.rx>15000){this.far.delete(id);this.tell([o])}
  // is it them or is it me? If everybody goes quiet, see whether this page can still reach its own website
  if(live){this.quiet=0;this.liveT=this.liveT||t;if(t-this.liveT>450)this.setConn(true)}
  else if(this.met){this.liveT=0;if(!this.quiet){this.quiet=t;this.ask=0;this.net_=null}const q=t-this.quiet;if(navigator.onLine===false)this.setConn(false);else{if(!this.ask||t-this.ask>2500){this.ask=t;this.net_=null;this.probe(t)}if(this.net_===false||this.net_===null&&t-this.ask>1000)this.setConn(false);if(this.net_===true&&!this.conn){this.okAt=this.okAt||t;if(this.okAt-this.lostAt<1900||t-this.okAt>7000)this.setConn(true)}if(q>7000&&this.up()&&t-this.wsT>15000&&this.net_===true){const w=this.ws;this.ws=null;this.wsT=0;try{w.close()}catch(e){}}}}else this.setConn(true)}
 async probe(id){const c=new AbortController(),k=setTimeout(()=>c.abort(),2000);let r=false;try{await fetch(location.href.split(/[?#]/)[0],{method:'HEAD',cache:'no-store',signal:c.signal});r=true}catch(e){}clearTimeout(k);if(this.ask===id)this.net_=r}
 // ---- the interface net.js uses
 peers(){return[this.meP,...this.far.values()]}
 presence(p){const d=this.meP.presence;for(const k in p)if(p[k]===null)delete d[k];else d[k]=p[k];const sees=[];for(const l of this.links.values())if(this.fresh(l)&&l.pid)sees.push([l.s,l.pid]);const t=this.now();for(const o of this.far.values())if(o.lane&&t-o.lane<3000&&!sees.some(q=>q[1]===o.peer))sees.push([-1,o.peer]);this.last=JSON.stringify({p:this.pid,n:++this.n,s:sees,d});if(P2P.only!=='backup')for(const l of this.links.values())this.put(l,this.last);if(t-this.laneT>1000/this.lane.hz-25&&this.laneNeed(t)&&this.lane.send(this.last))this.laneT=t;return Promise.resolve()}
 // how a player is connected: [route, round trip in ms or 0]
 route(id){for(const l of this.links.values())if(l.pid===id&&this.fresh(l))return[l.way||'direct',l.rtt||0];const o=this.far.get(id);if(!o)return['',0];return o.lane&&this.now()-o.lane<4000?['backup',0]:o.via?['bridged',0]:['',0]}
 async look(l){try{const S=await l.pc.getStats();let T=null,P=null;S.forEach(r=>{if(r.type==='transport'&&r.selectedCandidatePairId)T=r.selectedCandidatePairId});S.forEach(r=>{if(r.type==='candidate-pair'&&(T?r.id===T:r.nominated&&r.state==='succeeded'))P=r});if(!P)return;let y='direct';for(const k of[P.localCandidateId,P.remoteCandidateId]){const c=S.get(k);if(c&&c.candidateType==='relay')y='relay'}l.way=y;l.rtt=Math.round((P.currentRoundTripTime||0)*1000)}catch(e){}}
 // no seat was taken and nobody has called: there is no such match
 silent(){return!this.exists&&!this.met&&this.slot<SLOTS}
 // why nobody answered, in words
 why(){const L=this.lane.up();if(!this.exists&&this.slot<SLOTS)return'No match answered on that code. Check the four letters with your friend.';return'The match is there, but your two networks could not reach each other.'+(L?' Ask your friend to reload the page and try again.':' Try another network, for example a phone hotspot, or run the connection check under Join a match.')}
 onPeers(h){this.hs.push(h);return()=>{const i=this.hs.indexOf(h);if(i>=0)this.hs.splice(i,1)}}
 onConnection(h){this.ch.push(h);return()=>{const i=this.ch.indexOf(h);if(i>=0)this.ch.splice(i,1)}}
 leave(){if(!this.on)return Promise.resolve();this.on=false;clearInterval(this.tm);removeEventListener('pagehide',this.bye_);const b=JSON.stringify({p:this.pid,n:++this.n+1e6,b:1});for(let i=0;i<3;i++)for(const l of this.links.values())this.put(l,b);const ls=[...this.links.values()],w=this.ws;if(this.laneNeed(this.now())||P2P.only==='backup')this.lane.send(b);setTimeout(()=>{this.lane.stop();for(const l of ls)this.cut(l);try{w&&w.close()}catch(e){}},250);return Promise.resolve()}
}
