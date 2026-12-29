// GLSL for Apocalyp-ze! Shared chunks first, then one entry per program.
const GLSL={};
GLSL.head=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp sampler3D;precision highp sampler2DShadow;
`;
GLSL.quadVS=GLSL.head+`out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
GLSL.skyVS=GLSL.head+`out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,1.,1.);}`;
// puts one surface into the texture arrays: colour picture + grey sheet (normal x | normal y / roughness | height) + metal
GLSL.tileFS=GLSL.head+`in vec2 uv;out vec4 o;uniform sampler2D tC,tS,tM;uniform int uL,uK,uZ;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);if(uK==0){o=vec4(texelFetch(tC,p,0).rgb,max(texelFetch(tS,p+ivec2(0,uZ),0).r,.04));return;}
 vec2 m=(vec2(uL%6,uL/6)*128.+clamp(uv*128.,.5,127.5))/vec2(768.,512.);o=vec4(texelFetch(tS,p,0).r,texelFetch(tS,p+ivec2(uZ,0),0).r,textureLod(tM,m,0.).r,texelFetch(tS,p+uZ,0).r);}`;
// ---- lighting library ---------------------------------------------------------------
// Every program writes ONE colour. With two, Chrome on Windows compiles the whole program a second time at the first draw,
// on the graphics process's main thread. What reflections need travels in alpha instead: 5 bits roughness, 6 bits strength, -1 = moving.
// TIER: 1 plain, 2 with parallax, torch shadows and reflections. Safe mode (0) has its own small programs further down.
GLSL.light=`
float gpk(float ro,float rw){float w=floor(clamp(rw,0.,1.)*62.+fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))));return ro>=.5||w<1.?0.:floor(ro*62.+.5)*64.+w;}
uniform vec3 uEye;uniform vec4 uLP[8];uniform vec4 uLC[8];uniform int uLN;uniform vec4 uFP[4];uniform vec4 uFD[4];uniform vec4 uFC[4];uniform int uFN;uniform sampler2DArray tEnv;uniform vec4 uFog;uniform vec2 uFog2;uniform vec3 uRmin[10];uniform vec3 uRmax[10];uniform float uEnvOn,uTime;uniform sampler2DShadow tFS;uniform mat4 uFS;uniform float uFSOn;
vec2 octa(vec3 d){d/=abs(d.x)+abs(d.y)+abs(d.z);vec2 o=d.y>=0.?d.xz:(1.-abs(d.zx))*vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.);return o*.5+.5;}
vec3 env(vec3 P,vec3 R,int rm,float ro){vec3 a=uRmin[rm],b=uRmax[rm];vec3 c=vec3((a.x+b.x)*.5,1.9,(a.z+b.z)*.5);if(rm!=6){vec3 t=max((a-P)/R,(b-P)/R);float d=max(0.,min(t.x,min(t.y,t.z)));R=P+R*d-c;}return min(textureLod(tEnv,vec3(octa(normalize(R)),float(rm)),ro*5.5).rgb,vec3(6.));}
float ggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d+1e-4);}
vec3 spc(vec3 N,vec3 V,vec3 Lg,vec3 f0,float ro,float nl){vec3 H=normalize(V+Lg);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.),nv=max(dot(N,V),.05);float a=max(ro*ro,.012);float k=(ro+1.);k=k*k*.125;float vis=.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));vec3 F=f0+(1.-f0)*pow(1.-vh,5.);return F*min(ggx(nh,a)*vis,40.);}
#if TIER<2
float fsh(vec3 P,vec3 N){return 1.;}
#else
float fsh(vec3 P,vec3 N){if(uFSOn<.5)return 1.;vec4 s=uFS*vec4(P+N*.025,1.);if(s.w<=.1)return 1.;vec3 q=s.xyz/s.w*.5+.5;if(q.x<=0.||q.y<=0.||q.x>=1.||q.y>=1.||q.z>=1.)return 1.;
#ifdef FSH_SMOOTH
 // skin and cloth move, so nothing averages a dithered edge over time: use a wide fixed kernel instead
 q.z-=.00016;float k=0.;for(int i=0;i<6;i++){float a=float(i)*2.4,r=sqrt(float(i)+.4)*1.05/1024.;k+=textureLod(tFS,vec3(q.xy+vec2(cos(a),sin(a))*r,q.z),0.);}return k/6.;}
#else
 float an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;vec2 r=vec2(cos(an),sin(an))*(1.6/1024.);q.z-=.00012;return(textureLod(tFS,vec3(q.xy+r,q.z),0.)+textureLod(tFS,vec3(q.xy-r,q.z),0.)+textureLod(tFS,vec3(q.xy+vec2(-r.y,r.x)*.55,q.z),0.)+textureLod(tFS,vec3(q.xy+vec2(r.y,-r.x)*.55,q.z),0.))*.25;}
#endif
#endif
float coneF(int i,vec3 q,float d,float d2){float c=dot(-q,uFD[i].xyz);if(c<uFD[i].w)return 0.;float s=(c-uFD[i].w)/(1.-uFD[i].w);s=smoothstep(0.,.55,s)*(.55+.75*smoothstep(.45,1.,s));return s*(.35+.65*smoothstep(.4,5.,d))/(1.+d2*.022)*(1.-d2/1600.);}
// wr: how far each colour wraps past the terminator (skin lets red through). Bodies add the wet film in the same loop
#if defined(FSH_SMOOTH) && TIER>1
vec3 cN=vec3(0.,1.,0.);float cK=0.;
#define WET(q,l) if(cK>0.){float cn=max(dot(cN,q),0.);o+=l*cn*min(spc(cN,V,q,vec3(.045),.12,cn),vec3(6.))*cK;}
#else
#define WET(q,l)
#endif
vec3 dyn(vec3 P,vec3 N,vec3 V,vec3 alb,vec3 f0,float ro,vec3 wr){vec3 o=vec3(0.);for(int i=0;i<uLN;i++){vec3 q=uLP[i].xyz-P;float d2=dot(q,q),r=uLP[i].w;if(d2>r*r)continue;float d=sqrt(d2);q/=d;float n0=dot(N,q);vec3 nl=max((n0+wr)/(1.+wr),0.);float f=1.-d2/(r*r);vec3 lc=uLC[i].rgb*(f*f/(1.+d2*.55));o+=lc*(nl*alb+max(n0,0.)*spc(N,V,q,f0,ro,max(n0,0.)));WET(q,lc)}
 for(int i=0;i<uFN;i++){vec3 q=uFP[i].xyz-P;float d2=dot(q,q);if(d2>1600.)continue;float d=sqrt(d2);q/=d;float s=coneF(i,q,d,d2);if(s<=0.)continue;if(i==0)s*=fsh(P,N);float n0=dot(N,q);vec3 nl=max((n0+wr)/(1.+wr),0.);vec3 lc=uFC[i].rgb*s;o+=lc*(nl*alb+max(n0,0.)*spc(N,V,q,f0,ro,max(n0,0.)));WET(q,lc)}return o;}
vec3 fogit(vec3 c,vec3 P){vec3 d=P-uEye;float l=length(d);float h=max(0.,1.-max(P.y,0.)*uFog2.y);float f=1.-exp(-l*uFog.w*(.45+.9*h));return mix(c,uFog.rgb*(.7+.6*h),clamp(f,0.,.92));}
`;
// ---- static world -------------------------------------------------------------------
GLSL.worldVS=GLSL.head+`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in uint aM;layout(location=3)in vec2 aL;layout(location=4)in vec2 aU;layout(location=5)in vec4 aT;layout(location=6)in vec4 aV;
uniform mat4 uVP;uniform vec3 uRmin[10];uniform vec3 uRmax[10];out vec3 vP,vN;flat out int vM,vR;out vec2 vL,vU;out vec4 vT,vV;
invariant gl_Position;void main(){vP=aP;vN=aN;vM=int(aM);vL=aL;vU=aU;vT=aT;vT.rgb*=vM==11?10.:2.;vV=aV;vec3 q=aP+aN*.35;int r=0;float b=1e9;for(int i=0;i<10;i++){vec3 d=max(max(uRmin[i]-q,q-uRmax[i]),0.);float l=dot(d,d);if(l<b){b=l;r=i;}}vR=r;gl_Position=uVP*vec4(aP,1.);if(vM==21)gl_Position.z-=.00035*gl_Position.w;}`;
GLSL.worldFS=GLSL.head+GLSL.light+`in vec3 vP,vN;flat in int vM,vR;in vec2 vL,vU;in vec4 vT,vV;out vec4 o;uniform sampler2DArray tA,tN;uniform sampler2D tLM,tLD,tSign;uniform float uPom,uDet,uMB;uniform vec2 uWave;uniform sampler2DShadow tSh;uniform mat4 uSh;uniform float uShOn,uWet,uHi;
const float SC[24]=float[24](.25,.333,.5,1.,.5,.5,.5,.25,.5,.5,.75,.5,1.,1.,1.,1.,1.,1.,.4,1.,1.,1.,1.,1.);
const float PD[24]=float[24](.020,.016,.014,.016,.012,.02,.05,.026,.06,.040,.022,.0,.0,.0,.0,.0,.0,.0,.010,.0,.0,.0,.0,.0);
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 k=vec2(0.,1.);
#define HH(q) fract(sin(dot(q,vec2(41.3,289.1)))*4375.5)
return mix(mix(HH(i),HH(i+k.yx),f.x),mix(HH(i+k.xy),HH(i+k.yy),f.x),f.y);}
void main(){vec4 sg=texture(tSign,vU);vec3 N=normalize(vN),V=normalize(uEye-vP);if(vM==22){vec3 c=vT.rgb*(vT.a*5.2+.03);o=vec4(fogit(c,vP),0.);return;}
 vec3 e;float k;vec3 D;if(vV.a>.5){vec3 t=textureLod(tLM,vL,0.).rgb;e=t*t*t*8.;e*=clamp(pow(dot(e,vec3(.5,.7,.3))+.004,.42),.18,1.35);D=textureLod(tLD,vL,0.).rgb*2.-1.;k=length(D);D/=max(k,1e-3);}else{vec3 t=vV.rgb;e=t*t*t*8.;e*=clamp(pow(dot(e,vec3(.5,.7,.3))+.004,.42),.18,1.35);D=normalize(N+vec3(.12,.35,.1));k=.45;}
 vec3 alb;float ro,mt=0.;vec3 n=N;float al=1.,em=0.;
 if(vM==23){vec2 q=vP.xz;vec2 r=(textureLod(tN,vec3(q*.31+vec2(.013,.007)*uTime,16.),1.).rg+textureLod(tN,vec3(q*.67-vec2(.011,.019)*uTime,16.),1.).rg-1.)*uWave.x;float a=uTime*2.;for(int i=0;i<2;i++){float f=float(i);vec2 d=vec2(cos(f*2.1+.4),sin(f*2.1+.4));r+=d*cos(dot(q,d)*(5.+3.*f)+a*(1.+.4*f))*.018;}n=normalize(vec3(r.x*.55,1.,r.y*.55));alb=vT.rgb*vec3(.030,.048,.044);ro=.05;}
 else if(vM>=20){vec4 s=sg;alb=s.rgb*s.rgb*vT.rgb;ro=.55;al=s.a;em=vT.a;if(vM==21){if(al<.03)discard;float rd=step(.12,s.r-s.g);alb*=mix(.9,.24,rd);ro=mix(.8,.20,rd);}}
 else{vec3 an=abs(N);vec2 u;vec3 T,B;if(an.y>an.x&&an.y>an.z){u=vP.xz;T=vec3(1,0,0);B=vec3(0,0,1);}else if(an.x>an.z){u=vP.zy;T=vec3(0,0,1);B=vec3(0,1,0);}else{u=vP.xy;T=vec3(1,0,0);B=vec3(0,1,0);}if(vM==10&&vU.x>.5){u=u.yx;vec3 q=T;T=B;B=q;}vec2 wu=u,gdx=dFdx(u),gdy=dFdy(u);u*=SC[vM];float dist=length(uEye-vP),lay=float(vM);vec2 ux=gdx*SC[vM]*uMB,uy=gdy*SC[vM]*uMB;

#if TIER>1
  if(uPom>0.&&dist<11.&&PD[vM]>0.){vec3 vt=vec3(dot(V,T),dot(V,B),max(dot(V,N),.22));float k=smoothstep(11.,6.,dist);int ns=int(mix(18.,7.,vt.z)*uPom);vec2 st=-vt.xy/vt.z*PD[vM]*SC[vM]*k/float(ns);float hh=1.,ls=1./float(ns),ph=1.,t=textureGrad(tN,vec3(u,lay),ux,uy).a;vec2 pu=u;for(int i=0;i<20;i++){if(i>=ns||t>=hh)break;pu=u;ph=hh-t;u+=st;hh-=ls;t=textureGrad(tN,vec3(u,lay),ux,uy).a;}float af=max(t-hh,0.),w=ph/(ph+af+1e-4);u=mix(pu,u,w);}
#endif
  vec4 a=textureGrad(tA,vec3(u,lay),ux,uy),m=textureGrad(tN,vec3(u,lay),ux,uy);alb=a.rgb*a.rgb*1.55*vT.rgb;ro=a.a;mt=m.b;vec2 nx=(m.rg*2.-1.);alb*=mix(.72,1.12,smoothstep(.18,.62,m.a));if(uDet>0.&&dist<9.){float k=smoothstep(9.,2.5,dist);const mat2 R2=mat2(.8,-.6,.6,.8);float s2=vM==2||vM==9||vM==3||vM==6?3.7:4.6,l2=vM==2||vM==9||vM==3||vM==6||vM==11?0.:lay;vec2 v=R2*u*s2+.37;vec4 a2=textureGrad(tA,vec3(v,l2),R2*ux*s2,R2*uy*s2),m2=textureGrad(tN,vec3(v,l2),R2*ux*s2,R2*uy*s2);float lm=dot(a2.rgb,vec3(.33));float am=vM==2?.35:.75;alb*=1.+clamp((lm*lm-.27)*2.6,-.62,.55)*k*am;ro=clamp(ro+(a2.a-.7)*.35*k,.04,1.);nx+=(m2.rg*2.-1.)*mat2(.8,.6,-.6,.8)*k*am*.8;}
  if(uDet>0.){float df=smoothstep(7.5,1.2,dist)*uDet;if(df>0.){vec2 du=wu*2.3;vec2 gx=gdx*2.3,gy=gdy*2.3;vec4 d=textureGrad(tN,vec3(du,16.),gx,gy),da=textureGrad(tA,vec3(du,16.),gx,gy);nx+=(d.rg*2.-1.)*.62*df;alb*=mix(1.,da.r*da.r*4.2,df*.55);ro=clamp(ro+(da.a-.5)*.45*df,.05,1.);}}
  float mac=vnoise(vP.xz*.31+vP.y*.37)*.6+vnoise(vP.xy*.9+vP.zz*.7)*.4;alb*=.72+.56*mac;ro=clamp(ro+(mac-.5)*.22,.05,1.);
  if(an.y>.9&&N.y>0.&&uWet>0.){float w=vnoise(vP.xz*.42)*.62+vnoise(vP.xz*1.7+7.)*.38;float lim=vR==6?.38:vR==1?.6:.585;float p=smoothstep(lim,lim+.12,w-(m.a-.5)*.16);p*=vR==6?1.:.85;alb*=1.-.55*p;ro=mix(ro,.045,p);nx*=1.-.94*p;if(vR==6&&p>.3){vec2 rp=vP.xz*2.6;vec2 ci=floor(rp);float t0=fract(sin(dot(ci,vec2(12.9,78.2)))*437.5);float t=fract(uTime*1.3+t0);vec2 cc=fract(rp)-.5-(vec2(fract(t0*17.),fract(t0*31.))-.5)*.5;float rr=length(cc);float w2=sin((rr-t*.45)*60.)*smoothstep(.09,.0,abs(rr-t*.45))*(1.-t);nx+=normalize(cc+1e-4)*w2*.16*p;}}
  n=normalize(T*nx.x+B*nx.y+N*sqrt(max(.05,1.-dot(nx,nx))));}
 float sh=1.;if(uShOn>0.){vec4 s=uSh*vec4(vP+N*.04,1.);vec3 q=s.xyz*.5+.5;if(q.x>.01&&q.y>.01&&q.x<.99&&q.y<.99&&q.z<1.){float t=1./1024.;sh=(textureLod(tSh,vec3(q.xy+vec2(-t,-t*.4),q.z),0.)+textureLod(tSh,vec3(q.xy+vec2(t*.4,-t),q.z),0.)+textureLod(tSh,vec3(q.xy+vec2(t,t*.4),q.z),0.)+textureLod(tSh,vec3(q.xy+vec2(-t*.4,t),q.z),0.))*.25;vec2 ed=smoothstep(vec2(.5),vec2(.4),abs(q.xy-.5));sh=mix(1.,sh,ed.x*ed.y*.72*clamp(N.y*1.5+.35,0.,1.));}}
 float rw=0.;vec3 f0=mix(vec3(.04),alb,mt);vec3 df=alb*(1.-mt);float nd=max(dot(n,D),0.),gd=max(dot(N,D),.12);vec3 E=e*mix(1.,min(nd/gd,2.2),k*.85)*sh;
 vec3 c=df*E;{float nl=nd;vec3 H=normalize(V+D);float a=max(ro*ro,.02);float nv=max(dot(n,V),.05);vec3 F=f0+(1.-f0)*pow(1.-max(dot(V,H),0.),5.);c+=F*min(ggx(max(dot(n,H),0.),a)*.25/(mix(nv,1.,.5)),14.)*e*k*nl*sh*.55;}
 if(uEnvOn>0.){vec3 R=reflect(-V,n);float nv=max(dot(n,V),0.);vec3 F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.);float oc=clamp(dot(e,vec3(.33))*3.+.12,0.,1.);c+=env(vP,R,vR,ro)*F*oc*mix(1.,sh,.6);rw=dot(F,vec3(.3333))*oc;}
 c+=dyn(vP,n,V,df,f0,ro,vec3(0.));if(em>0.)c+=alb*em*4.2;
#if TIER>1
 o=vec4(fogit(c,vP),gpk(ro,rw));
#else
 o=vec4(fogit(c,vP),1.);
#endif
 if(vM==21)o=vec4(o.rgb*al,al);}`;
// ---- skinned instances ---------------------------------------------------------------
GLSL.modelVS=GLSL.head+`layout(location=0)in vec4 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aMt;layout(location=4)in uvec4 aB;layout(location=5)in vec4 aW;layout(location=6)in float aI;
uniform mat4 uVP;uniform sampler2D tB;uniform vec4 uQ;uniform float uDepthOnly;out vec3 vP,vN,vBP,vBN;out vec4 vC,vMt;flat out vec4 vA,vF,vG,vH;flat out int vWb;flat out float vZ;out float vE,vGore;
vec4 tx(int i){return texelFetch(tB,ivec2(i&255,i>>8),0);}
void main(){int b=int(aI+.5);vA=tx(b);vF=tx(b+1);vG=tx(b+2);vH=tx(b+3);b+=4;vZ=mod(floor(aP.w*65535.+.5),256.);vWb=b+int(vH.z+.5)*3;vec4 p=vec4(uQ.xyz+aP.xyz*uQ.w*65535.,1.);vec3 n=normalize(aN.xyz);vec3 P=vec3(0.),N=vec3(0.);float g=0.;
 for(int k=0;k<4;k++){float w=aW[k];if(w<=0.)continue;int i=b+int(aB[k])*3;vec4 r0=tx(i),r1=tx(i+1),r2=tx(i+2);P+=w*vec3(dot(r0,p),dot(r1,p),dot(r2,p));vec3 q=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n));N+=w*q;if(dot(r0.xyz,r0.xyz)<1e-5)g+=w;}
 int wc=int(vH.x+.5);if(wc>0&&uDepthOnly<.5){vec3 nn=normalize(N+1e-6);for(int k=0;k<wc;k++){vec4 w=tx(vWb+k);float q=length(p.xyz-w.xyz);if(q<w.w)P-=nn*smoothstep(w.w,w.w*.2,q)*w.w*.62;}}
 vP=P;vN=N;vBP=p.xyz;vBN=n;vC=aC;vMt=aMt;vE=(aN.w<0.?aN.w*127.+256.:aN.w*127.)/255.;vGore=g;gl_Position=uVP*vec4(P,1.);}`;
GLSL.modelDecl=`in vec3 vP,vN,vBP,vBN;in vec4 vC,vMt;flat in vec4 vA,vF,vG,vH;flat in int vWb;in float vE,vGore;out vec4 o;uniform sampler2D tB;uniform sampler2DArray tA,tN;uniform sampler3D tP0,tP1;uniform vec3 uPo,uPs,uPn;uniform float uVM,uExpo,uDet,uStat,uMB;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
GLSL.modelPre=`void main(){if(!(dot(vN,vN)>1e-6))discard;vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<-.35)N=-N;vec3 Ng=N;float room=vA.x,cloak=vG.z,burn=vG.x,frz=vG.y,flash=vA.w,dist=length(uEye-vP);
 float fr=pow(1.-max(dot(N,V),0.),2.);if(cloak>0.){float a=mix(1.,.07+.5*fr,cloak);if(ign(gl_FragCoord.xy)>a)discard;}
 vec3 bp=vBP*vF.w,bn=vBN;vec2 ru=vec2(bp.x*2.2+bp.z*1.4,bp.y*.42),rux=dFdx(ru),ruy=dFdy(ru);vec3 an=abs(bn);an=an*an*an;an/=an.x+an.y+an.z;
`;
// one lighting model for everything that moves: undead skin, cloth, wet meat, metal
GLSL.modelLit=` if(wd>0.){float dp=smoothstep(.0,.65,wd);alb=mix(tex*.95,tex*vec3(.34,.20,.20),dp);float rb=abs(fract(vBP.y*13.+gn*.7)-.5);bone=smoothstep(.34,.42,wd)*smoothstep(.16,.10,rb)*step(-.12,gn);alb=mix(alb,vec3(.50,.42,.29)*(.55+.7*m.a),bone);ro=mix(.13+.2*a.a,.4,bone);ao*=1.-.62*dp;float rim=smoothstep(.0,.06,wd)*smoothstep(.17,.07,wd);alb=mix(alb,vec3(.30,.09,.075),rim*.5);wn*=1.6;}
 // blood film: painted by hits, thickest around wounds, runs downwards
 float bf=vH.y;if(bf>0.||wc>0){float run=uDet>0.?textureGrad(tA,vec3(ru,17.),rux,ruy).r:.5+ns;float f=max(bf*1.25,smoothstep(-.85,-.02,wd)*1.0);float t=smoothstep(1.02-f,1.16-f,.34+gn*.9+(gz.a-.5)*.75+(run-.5)*1.5+.2);if(wd>0.)t*=.4;float th=t*(.35+1.5*clamp(.5+gn*1.4+(gz.a-.5),0.,1.));bool bile=mod(vH.w,2.)>.5;alb=alb*exp(-th*(bile?vec3(1.2,1.0,4.5):vec3(1.45,5.8,6.6)))+(bile?vec3(.036,.038,.005):vec3(.0150,.0006,.0005))*th;ro=mix(ro,.07+.09*a.a,t);ao=mix(ao,max(ao,.75),t*.5);mt*=1.-t;wn*=1.-.55*t;coat=max(coat,t*min(1.,th));}
 {float l=length(wn);if(l>0.)N=normalize(N+wn*nk);}
 if(frz>0.){float fz=frz*(.55+.6*m.a);alb=mix(alb,vec3(.42,.6,.78),clamp(fz,0.,.85));ro=mix(ro,.16,frz);}
 if(burn>0.){alb*=1.-.72*burn;ro=mix(ro,.75,burn*.6);}
 vec3 pc=(vP+Ng*.25-uPo)/uPs;pc=(pc+.5)/uPn;vec3 f=textureLod(tP0,pc,0.).rgb;f=f*f*f*16.;f*=clamp(pow(dot(f,vec3(.33,.45,.2))+.004,.36),.30,1.3);vec3 D=textureLod(tP1,pc,0.).rgb*2.-1.;float k=length(D);vec3 Dn=D/max(k,1e-3);
 // skin scatters: red uses a softer normal and wraps past the terminator
 bool skin=L==12||L==14;vec3 nd=skin?mix(vec3(dot(Ng,D)),vec3(dot(N,D)),vec3(.45,.95,1.)):vec3(dot(N,D));vec3 E=f*max(.24+.52*nd,.045)*ao;vec3 f0=mix(vec3(skin?.035:.045),alb,mt),df0=alb*(1.-mt);vec3 c=df0*E;
 if(skin){c+=vec3(.20,.035,.018)*alb*f*.55*pow(clamp(1.-abs(dot(N,Dn)),0.,1.),2.)*k;}
 {float nl=max(dot(N,Dn),0.);vec3 H=normalize(V+Dn);float nh=max(dot(N,H),0.),aa=max(ro*ro,.03);vec3 F=f0+(1.-f0)*pow(1.-max(dot(V,H),0.),5.);float g=min(ggx(nh,aa)*.3,9.);if(skin)g=g*.55+min(ggx(nh,max(aa*.28,.02))*.12,5.);c+=F*g*f*k*nl*ao*.6;}
 {vec3 R=reflect(-V,N);float nv=max(dot(N,V),0.);vec3 F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.);float so=clamp(pow(nv+ao,2.)-1.+ao,0.,1.);c+=env(vP,R,int(room+.5),ro)*F*mix(ao,so,.5)*(L==15?1.15:.75);if(coat>.02){float fc=(.035+.965*pow(1.-nv,5.))*coat;c+=env(vP,R,int(room+.5),.09)*fc*clamp(dot(f,vec3(.5)),.12,1.1)*mix(ao,1.,.4)*1.35;
#if defined(FSH_SMOOTH) && TIER>1
 if(coat>.25&&dist<7.){cN=normalize(mix(N,Ng,.35));cK=coat*.8;}
#endif
}}
 c+=f*fr*(.006+alb*.05)*ao;c+=dyn(vP,N,V,df0,f0,ro,skin?vec3(.42,.14,.09):vec3(.05))*(.3+.7*ao);
 float em=vE*vF.a==0.?0.:vE;vec3 ec=vA.z>0.?vec3(1.,.09,.04)*vA.z:emc;c+=ec*em*(2.3*abs(vG.w))*(wd>0.?0.:1.);
 if(burn>0.){float t=textureLod(tA,vec3(bp.xy*2.3+vec2(uTime*.05,-uTime*.32),12.),1.).g;c+=vec3(1.,.26,.04)*burn*smoothstep(.45,.62,t)*1.6;}
 if(cloak>0.)c=mix(c,c*.3+vec3(.12,.4,.55)*fr*1.6,cloak);
 c+=vec3(1.,.32,.22)*flash*(.02+.22*fr);if(vA.y>0.)c+=vec3(1.,.2,.12)*vA.y*(fr*1.4+.05);
 o=vec4(uVM>0.?c:fogit(c,vP),TIER>1?(uStat>0.?0.:-1.):1.);}`;
GLSL.modelFS=GLSL.head+GLSL.light+GLSL.modelDecl+`flat in float vZ;uniform vec4 uSk,uSf;uniform vec3 uSb;uniform sampler2DArray tPt;
`+GLSL.modelPre+` vec4 gz=vec4(.5);float gn=0.;if(uDet>0.){gz=texture(tN,vec3(bp.xy*1.35+bp.z*1.1,17.));gn=texture(tA,vec3(bp.yz*2.1+bp.x*1.6,17.)).r-.5;}float ns=texture(tA,vec3(bp.xy*1.7+bp.z*1.3,13.)).g-.36;
 // shot wounds: craters in bind space, torn rim, wet interior
 float wd=-9.;int wc=int(vH.x+.5);for(int i=0;i<wc;i++){vec4 w=texelFetch(tB,ivec2((vWb+i)&255,(vWb+i)>>8),0);float q=length(vBP-w.xyz)/w.w;q+=gn*.9+(gz.a-.5)*.5;wd=max(wd,1.-q);}
 vec4 mw=vMt;mw.z=max(mw.z,smoothstep(.05,.3,vGore));mw+=vec4(0.,ns*.9,ns*1.5,0.)*step(.02,mw);if(wd>0.)mw=vec4(0.,0.,1.,0.);int L=12;float b=mw.x;if(mw.y>b){L=13;b=mw.y;}if(mw.z>b){L=14;b=mw.z;}if(mw.w>b)L=15;
 float sc=L==12?2.6:L==13?3.2:L==14?3.6:uStat>0.?1.15:4.5;vec3 q=bp*sc;vec3 dx=dFdx(q)*uMB,dy=dFdy(q)*uMB;vec4 a=vec4(0.),m=vec4(0.);float w=0.;vec3 tn=vec3(0.);float df=uDet>0.?smoothstep(4.5,1.1,dist)*uDet:0.;
 for(int i=0;i<3;i++){float k=an[i];if(k<.22)continue;vec2 u=i==0?q.zy:i==1?q.xz:q.xy,ux=i==0?dx.zy:i==1?dx.xz:dx.xy,uy=i==0?dy.zy:i==1?dy.xz:dy.xy;vec4 s=textureGrad(tA,vec3(u,float(L)),ux,uy),t=textureGrad(tN,vec3(u,float(L)),ux,uy);vec2 z=t.rg*2.-1.;if(df>0.&&k>.4){float ds=L==12?4.3:L==15?5.:3.1,dl=L==12?12.:16.;vec4 d=textureGrad(tN,vec3(u*ds+.37,dl),ux*ds,uy*ds);z+=(d.rg*2.-1.)*df*(L==15?.35:.75);s.rgb*=1.+(d.a-.5)*df*(L==15?.35:.7);}a+=s*k;m+=t*k;z*=k;tn+=i==0?vec3(0.,z.y,z.x):i==1?vec3(z.x,0.,z.y):vec3(z.x,z.y,0.);w+=k;}
 a/=w;m/=w;tn/=w;
 // detail normal: bring bind-space offset to world through the surface frame
 vec3 px=dFdx(vP),py=dFdy(vP),bx=dFdx(vBP),by=dFdy(vBP);float d11=dot(bx,bx),d12=dot(bx,by),d22=dot(by,by),r1=dot(tn,bx),r2=dot(tn,by),dt=d11*d22-d12*d12;vec3 wn=vec3(0.);if(dt>1e-18){float s=(r1*d22-r2*d12)/dt,t=(r2*d11-r1*d12)/dt;wn=px*s+py*t;float l=length(wn);if(l>3.)wn=vec3(0.);}
 vec3 tex=a.rgb*a.rgb;if(L==13&&max(uStat,uVM)>0.){tex=mix(tex,vec3(.25),.74);a.a=mix(a.a,.54,.7);m.a=mix(m.a,.5,.7);tn*=.45;} // polymer and wood, not cloth
 vec3 base=vC.rgb*vC.rgb;bool pnt=uSk.w>0.&&vZ>.5&&vZ<3.5;
 // the pattern lies on the gun from the side, the way a dipped finish does
 if(pnt&&uSk.x>-.5&&vZ<uSk.z){vec2 su=an.x>max(an.y,an.z)?bp.zy:an.y>an.z?bp.zx:bp.xy;float k=textureLod(tPt,vec3(su*uSk.y,uSk.x),max(0.,log2(dist*uSf.w))).r;base=mix(base,uSb,clamp((k-.5)*uSf.z+.5,0.,1.));}
 if(vGore>.02)base=mix(base,vec3(.2,.012,.01),smoothstep(.02,.35,vGore));vec3 alb=base*tex*4.*vF.rgb;float ro=a.a,mt=L==15?.7:0.;float ao=vC.a*(L==15?1.:(.42+1.05*m.a));ao=min(ao,1.);
 if(L==14){float l=dot(base,vec3(.4,.3,.3));alb=mix(tex*.95*(.40+1.5*l),alb*.40,.3);alb*=mix(.30,1.12,smoothstep(.22,.68,gz.a+gn*.35));ro*=.75;}
 if(L==12)alb=mix(alb,alb*alb*1.5,.25);
 if(L==15){float wr=smoothstep(.55,.2,m.a);ro=clamp(ro*(vC.a*.5+.6),.12,1.);alb=min(alb*1.25,vec3(.95));mt=mix(.7,.4,wr);}
 if(pnt){ro=clamp(uSf.x+(ro-.5)*.45,.07,1.);mt=uSf.y;}
 float nk=L==15?.6:L==12?1.05:1.2;vec3 emc=vC.rgb*vC.rgb;
 float bone=0.,coat=0.;
`+GLSL.modelLit;
// characters: baked colour, normal and roughness maps plus tiling pores and weave up close
GLSL.bodyVS=GLSL.head+`layout(location=0)in vec4 aP;layout(location=1)in vec2 aN;layout(location=2)in vec2 aX;layout(location=3)in vec4 aMt;layout(location=4)in uvec4 aB;layout(location=5)in vec4 aW;layout(location=6)in float aI;layout(location=7)in vec2 aU;
uniform mat4 uVP;uniform sampler2D tB;uniform vec4 uQ;uniform float uDepthOnly;uniform vec3 uJ[20];uniform vec4 uHd;uniform vec2 uHs;out vec3 vP,vN,vBP,vBN;out vec2 vU;out vec4 vC,vMt;flat out vec4 vA,vF,vG,vH;flat out int vWb;out float vE,vGore;
vec4 tx(int i){return texelFetch(tB,ivec2(i&255,i>>8),0);}
void main(){int b=int(aI+.5);vA=tx(b);vF=tx(b+1);vG=tx(b+2);vH=tx(b+3);b+=4;vWb=b+int(vH.z+.5)*3;vec4 p=vec4(uQ.xyz+aP.xyz*uQ.w*65535.,1.);vec3 n=vec3(aN,1.-abs(aN.x)-abs(aN.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);n=normalize(n);vU=aU;
 // fingers bend as a chain of arcs beyond the knuckles, each a little out of step
 int hb=int(aB.x);if((hb==8||hb==11)&&aW.x>.5&&vH.w>1.5){float sd=hb==8?1.:-1.,hs=hb==8?uHs.x:uHs.y,q=floor(vH.w*.5),cu=hb==8?mod(q,16.):floor(q/16.);if(hs>0.&&cu>.5){vec3 d=vec3(.65983*sd,-.74981,.04999),m=vec3(-.75075*sd,-.66066,0.),w=vec3(uHd.x*sd,uHd.yz),o=(p.xyz-w)/hs;float a=dot(o,d),L=a-.084;if(L>0.){float b2=dot(o,m),k=(cu-8.)/7.*13.5*(1.+.30*sin(o.z*88.+vA.x+cu*.6)),ex=max(L-.115,0.);L-=ex;if(abs(k)>.05){float f=k*L,sf=sin(f),cf=cos(f),na=.084+sf/k-b2*sf+ex*cf,nb=(1.-cf)/k+b2*cf+ex*sf;p.xyz+=hs*(d*(na-a)+m*(nb-b2));float nd=dot(n,d),nm=dot(n,m);n+=d*(nd*cf-nm*sf-nd)+m*(nd*sf+nm*cf-nm);}}}}
vec3 P=vec3(0.),N=vec3(0.),X=vec3(0.),Y=vec3(0.),Z=vec3(0.),C=vec3(0.);float g=0.,mk=1.;vec4 c=vec4(uJ[int(max(aB.x,aW.y>.02?aB.y:0u))],1.);
 for(int k=0;k<4;k++){float w=aW[k];if(w<=0.)continue;int i=b+int(aB[k])*3;vec4 r0=tx(i),r1=tx(i+1),r2=tx(i+2);if(k==0)mk=length(r0.xyz);P+=w*vec3(dot(r0,p),dot(r1,p),dot(r2,p));vec3 q=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n));N+=w*q;X+=w*r0.xyz;Y+=w*r1.xyz;Z+=w*r2.xyz;C+=w*vec3(dot(r0,c),dot(r1,c),dot(r2,c));if(dot(r0.xyz,r0.xyz)<1e-5)g+=w;}
 // joints keep their volume: blend the rotation, not the positions, around the joint itself
 if(aW.x<.995&&g<=0.){bool ok=true;for(int k=0;k<3;k++){vec3 cx=cross(Y,Z);float dt=dot(X,cx);if(dt<.04){ok=false;break;}vec3 cy=cross(Z,X),cz=cross(X,Y);X=.5*(X+cx/dt);Y=.5*(Y+cy/dt);Z=.5*(Z+cz/dt);}if(ok){vec3 q=p.xyz-c.xyz;P=C+mk*vec3(dot(X,q),dot(Y,q),dot(Z,q));N=vec3(dot(X,n),dot(Y,n),dot(Z,n));}}
 int wc=int(vH.x+.5);if(wc>0&&uDepthOnly<.5){vec3 nn=normalize(N+1e-6);for(int k=0;k<wc;k++){vec4 w=tx(vWb+k);float q=length(p.xyz-w.xyz);if(q<w.w)P-=nn*smoothstep(w.w,w.w*.2,q)*w.w*.62;}}
 vP=P;vN=N;vBP=p.xyz;vBN=n;vC=vec4(1.,1.,1.,aX.x);vMt=aMt;vE=aX.y;vGore=g;gl_Position=uVP*vec4(P,1.);}`;
GLSL.bodyFS=GLSL.head+'\n#define FSH_SMOOTH\n'+GLSL.light+`in vec2 vU;uniform sampler2D tC,tM;uniform float uRd;`+GLSL.modelDecl+GLSL.modelPre+` int ax=an.x>an.y?(an.x>an.z?0:2):(an.y>an.z?1:2);vec3 qx=dFdx(bp)*uMB,qy=dFdy(bp)*uMB;vec2 d0=ax==0?bp.zy:ax==1?bp.xz:bp.xy,dx=ax==0?qx.zy:ax==1?qx.xz:qx.xy,dy=ax==0?qy.zy:ax==1?qy.xz:qy.xy;
 vec4 gz=vec4(.5);float gn=0.,ns=0.,wd=-9.;int wc=int(vH.x+.5);if(wc>0||vH.y>0.||vGore>.01||frz>0.){gz=textureGrad(tN,vec3(d0*1.35,17.),dx*1.35,dy*1.35);gn=textureGrad(tA,vec3(d0*2.1+.3,17.),dx*2.1,dy*2.1).r-.5;ns=gz.a-.5;}
 for(int i=0;i<wc;i++){vec4 w=texelFetch(tB,ivec2((vWb+i)&255,(vWb+i)>>8),0);float q=length(vBP-w.xyz)/w.w;q+=gn*.9+(gz.a-.5)*.5;wd=max(wd,1.-q);}
 vec4 mw=vMt;mw.z=max(mw.z,smoothstep(.05,.3,vGore));if(wd>0.)mw=vec4(0.,0.,1.,0.);int L=12;float b=mw.x;if(mw.y>b){L=13;b=mw.y;}if(mw.z>b){L=14;b=mw.z;}if(mw.w>b)L=15;
 vec4 c0=texture(tC,vU);vec3 n0=texture(tM,vU).rgb;vec3 alb=c0.rgb*c0.rgb*vF.rgb*.50,emc=c0.rgb*c0.rgb;emc/=max(emc.r,max(emc.g,emc.b))+.02;{float rd=uRd*smoothstep(.70,.93,1.-max(alb.g,alb.b)/max(alb.r,1e-3));alb*=1.-.52*rd;}float ro=n0.b,ao=vC.a,mt=0.,bone=0.,coat=0.;vec2 nm=n0.rg*2.-1.0039;
 vec3 px=dFdx(vP),py=dFdy(vP),wn=vec3(0.);{vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 r1=cross(py,Ng),r2=cross(Ng,px);float sg=dot(px,r1)<0.?-1.:1.;vec3 gu=(r1*ux.x+r2*uy.x)*sg,gv=(r1*ux.y+r2*uy.y)*sg;gu-=Ng*dot(gu,Ng);if(dot(gu,gu)>1e-18){vec3 T=normalize(gu),B=cross(Ng,T);if(dot(B,gv)<0.)B=-B;wn=(T*nm.x+B*nm.y)/sqrt(max(.06,1.-dot(nm,nm)));}}
 float df=uDet>0.?smoothstep(4.2,1.0,dist):0.;if(df>0.){float k=L==12?10.5:L==13?9.:L==14?6.:8.,ly=L==12?16.:float(L);vec4 d=textureGrad(tN,vec3(d0*k,ly),dx*k,dy*k);vec2 z=(d.rg*2.-1.)*df*(L==15?.22:L==13?.55:.62);float hv=1.+(d.a-.5)*df*(L==15?.2:L==13?.62:.5);alb*=hv;ro=clamp(ro+(.5-d.a)*df*.25,.06,1.);
  vec3 tn=ax==0?vec3(0.,z.y,z.x):ax==1?vec3(z.x,0.,z.y):vec3(z.x,z.y,0.);vec3 bx=dFdx(vBP),by=dFdy(vBP);float d11=dot(bx,bx),d12=dot(bx,by),d22=dot(by,by),r1=dot(tn,bx),r2=dot(tn,by),dt=d11*d22-d12*d12;if(dt>1e-18){float s=(r1*d22-r2*d12)/dt,t=(r2*d11-r1*d12)/dt;vec3 e=px*s+py*t;float l=length(e);if(l<3.)wn+=e;}}
 {float rd=uRd*smoothstep(.72,.93,1.-max(alb.g,alb.b)/max(alb.r,1e-3))*step(alb.r,.10);ro=mix(ro,.10+ro*.28,rd*.85);coat=rd*.8;}
 if(L==12)alb*=.86;vec4 a=vec4(alb,ro),m=vec4(0.,0.,0.,.5+(gz.a-.5)*.6);vec3 tex=vec3(.25,.05,.04);
 if(wd>0.||vGore>.02){tex=textureGrad(tA,vec3(d0*3.6,14.),dx*3.6,dy*3.6).rgb;tex*=tex;float gk=max(step(0.,wd),smoothstep(.02,.35,vGore));alb=mix(alb,tex*.34*mix(.35,1.15,smoothstep(.22,.68,gz.a+gn*.35)),gk);ro=mix(ro,.2,gk);ao=mix(ao,max(ao,.7),gk);}
 if(L==15){float pl=smoothstep(.72,.42,ro);mt=.62*pl;alb=mix(alb,min(alb*1.7,vec3(.9)),pl);}
 float nk=1.;
`+GLSL.modelLit;
// the paint shop: draws a body spread out flat over its own colour map
GLSL.paintVS=GLSL.head+`layout(location=0)in vec4 aP;layout(location=1)in vec2 aN;layout(location=7)in vec2 aU;uniform vec4 uQ;uniform vec2 uO;out vec2 vU;out vec3 vP,vN;
void main(){vec3 n=vec3(aN,1.-abs(aN.x)-abs(aN.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);vN=normalize(n);vP=uQ.xyz+aP.xyz*uQ.w*65535.;vU=aU;vec2 q=aU+uO;if(uO.x>8.){vU=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));q=vU;}gl_Position=vec4(q*2.-1.,0.,1.);}`;
GLSL.paintFS=GLSL.head+`in vec2 vU;in vec3 vP,vN;out vec4 o;uniform sampler2D tC,tK,tZ;uniform highp sampler2DArray tPt;uniform vec3 uA[4];uniform vec4 uS;uniform vec2 uO;uniform float uN;
void main(){vec3 c=texture(tC,vU).rgb;if(uO.x>8.){o=vec4(c,1.);return;}vec2 z=vU*uN-.5,f=fract(z);ivec2 i=ivec2(floor(z)),mx=ivec2(int(uN)-1);vec4 w=vec4(0.);for(int k=0;k<4;k++){ivec2 d=ivec2(k&1,k>>1);int n=int(texelFetch(tZ,clamp(i+d,ivec2(0),mx),0).r*255.+.5);w[n&3]+=(d.x>0?f.x:1.-f.x)*(d.y>0?f.y:1.-f.y);}
 float d=texture(tK,vU).r*2.008;d=mix(1.,d*d,.88);float k=0.;if(uS.x>-.5){vec3 a=abs(normalize(vN));a*=a;a*=a;a/=a.x+a.y+a.z;vec3 p=vP*uS.y;k=a.x*texture(tPt,vec3(p.yz,uS.x)).r+a.y*texture(tPt,vec3(p.xz,uS.x)).r+a.z*texture(tPt,vec3(p.yx,uS.x)).r;k=clamp((k-.5)*uS.w+.5,0.,1.);}
 vec3 s=vec3(0.);for(int n=1;n<4;n++)s+=w[n]*mix(uA[n-1],uA[3],k*step(float(n),uS.z));o=vec4(sqrt(clamp(c*c*w.x+s*d,0.,1.)),1.);}`;
GLSL.depthFS=GLSL.head+`in vec3 vN;flat in vec4 vG;void main(){if(vG.z>.5||!(dot(vN,vN)>1e-6))discard;}`;
GLSL.wdepthVS=GLSL.head+`layout(location=0)in vec3 aP;uniform mat4 uVP;invariant gl_Position;void main(){gl_Position=uVP*vec4(aP,1.);}`;
GLSL.wdepthFS=GLSL.head+`void main(){}`;
// ---- sprites: particles, decals, beams, glows ----------------------------------------
GLSL.spriteVS=GLSL.head+`layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;layout(location=2)in vec4 a2;layout(location=3)in vec4 a3;uniform mat4 uVP;uniform vec3 uRt,uUp,uEye;out vec2 vU;out vec4 vC;flat out vec4 vX;out vec3 vP;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float t=a3.x;vec2 sz=a0.w*vec2(1.,1.);vec3 P=a0.xyz;vec3 ax=a1.xyz;float mode=a3.w;
 if(mode<.5){float c=cos(a1.w),s=sin(a1.w);vec2 r=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*a0.w;P+=uRt*r.x+uUp*r.y;}
 else if(mode<1.5){vec3 d=normalize(ax);vec3 v=normalize(uEye-P);vec3 sd=normalize(cross(d,v));P+=ax*(q.y*.5);P+=sd*q.x*a0.w*clamp(length(uEye-P)*.55,.04,1.);}
 else{vec3 n=normalize(ax);vec3 u=normalize(abs(n.y)<.9?cross(vec3(0,1,0),n):cross(vec3(1,0,0),n));vec3 v=cross(n,u);float c=cos(a1.w),s=sin(a1.w);vec2 r=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*a0.w;P+=u*r.x+v*r.y+n*.012;}
 vU=(vec2(mod(t,4.),floor(t/4.))+.5+q*vec2(.495,-.495))/4.;vC=a2;vX=a3;vP=P;gl_Position=uVP*vec4(P,1.);if(mode>1.5)gl_Position.z-=.0006*gl_Position.w;}`;
GLSL.spriteFS=GLSL.head+`in vec2 vU;in vec4 vC;flat in vec4 vX;in vec3 vP;out vec4 o;uniform sampler2D tS,tD;uniform vec2 uRes;uniform vec2 uNF;uniform vec4 uFog;uniform vec3 uEye;uniform sampler3D tP0;uniform vec3 uPo,uPs,uPn;uniform float uSoft;
float lz(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
void main(){vec4 t=texture(tS,vU);float a=t.a*vC.a;if(a<.004)discard;vec3 c=t.rgb*vC.rgb;if(vX.z>0.){vec3 f=texture(tP0,((vP-uPo)/uPs+.5)/uPn).rgb;f=f*f*f*16.;c*=mix(vec3(1.),f*(vX.w>1.5?.13:.28)+.015,vX.z);if(vX.w>.5&&vX.w<1.5){vec2 q=fract(vU*4.)*2.-1.;float nz=sqrt(max(0.,1.-dot(q,q)));vec3 n=vec3(q,nz);float hl=pow(max(dot(n,vec3(-.40,.55,.733)),0.),42.)+.4*pow(max(dot(n,vec3(.62,-.25,.74)),0.),18.);c=c*(.6+1.5*(1.-nz))+f*hl*.16;a*=mix(.50,.93,nz);}}
 if(uSoft>0.&&vX.w<1.5){float d=lz(texture(tD,gl_FragCoord.xy/uRes).r)-lz(gl_FragCoord.z);a*=clamp(d*3.,0.,1.);}
 float l=length(vP-uEye);float fg=exp(-l*uFog.w*.8);if(vX.y>0.)a*=fg;else c=mix(uFog.rgb,c,fg);o=vec4(c*a,a*(1.-vX.y));}`;
// ---- projected decals: a box per splat, shaped by the depth behind it -----------------
GLSL.recon=`uniform highp sampler2D tD;uniform mat4 uIV;uniform vec2 uIn;
vec3 wpos(vec2 u,float d){float z=d<.04?0.:(d-.04)/.96;vec4 q=uIV*vec4(vec3(u,z)*2.-1.,1.);return q.xyz/q.w;}
`;
// which way a surface faces, from the depth of its neighbours; the nearer neighbour wins at edges
GLSL.face=`vec3 face(ivec2 p,float d,vec3 P,vec3 E){ivec2 m=ivec2(uIn)-1;vec2 c=(vec2(p)+.5)/uIn,s=1./uIn;float l=texelFetch(tD,max(p-ivec2(1,0),ivec2(0)),0).r,r=texelFetch(tD,min(p+ivec2(1,0),m),0).r,b=texelFetch(tD,max(p-ivec2(0,1),ivec2(0)),0).r,t=texelFetch(tD,min(p+ivec2(0,1),m),0).r;
 vec3 Q=wpos(c,d);vec3 X=abs(r-d)<abs(l-d)?wpos(c+vec2(s.x,0.),r)-Q:Q-wpos(c-vec2(s.x,0.),l),Y=abs(t-d)<abs(b-d)?wpos(c+vec2(0.,s.y),t)-Q:Q-wpos(c-vec2(0.,s.y),b);vec3 n=cross(X,Y);float k=length(n);n=k>0.?n/k:normalize(E-P);return dot(n,E-P)<0.?-n:n;}
`;
GLSL.decalVS=GLSL.head+`layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;layout(location=2)in vec4 a2;layout(location=3)in vec4 a3;uniform mat4 uVP;uniform float uTime;flat out vec4 d0,d1,d2,d3;
void main(){int b=1<<gl_VertexID;vec3 q=vec3((0x287a&b)!=0,(0x02af&b)!=0,(0x31e3&b)!=0)*2.-1.;vec3 U=a1.xyz,N=a2.xyz,W=cross(N,U);vec3 P=a0.xyz+U*q.x*a0.w+W*q.y*a1.w+N*q.z*a2.w;d0=a0;d1=a1;d2=a2;d3=a3;vec4 C=uVP*vec4(a0.xyz,1.);gl_Position=(a3.z<=0.||a3.y>uTime||C.w>4.&&max(a0.w,a1.w)<C.w*.0024)?vec4(2.,2.,2.,1.):uVP*vec4(P,1.);}`;
GLSL.decalHead=`flat in vec4 d0,d1,d2,d3;uniform sampler2D tBl;
float hgt(vec2 l,float tile){vec2 u=(vec2(mod(tile,4.),floor(tile*.25))+.5+vec2(l.x,-l.y)*.488)*.25;return texture(tBl,u).r;}
float vh(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vh(i),vh(i+vec2(1.,0.)),f.x),mix(vh(i+vec2(0.,1.)),vh(i+1.),f.x),f.y);}
// thickness of the splat at this pixel, 0 when outside. nr: local coords
float splat(vec3 P,out vec2 l,out float wet){vec3 r=P-d0.xyz;vec3 U=d1.xyz,N=d2.xyz,W=cross(N,U);l=vec2(dot(r,U)/d0.w,dot(r,W)/d1.w);float z=dot(r,N)/d2.w;wet=0.;if(max(abs(l.x),abs(l.y))>1.||abs(z)>1.)return 0.;
 vec3 g=cross(dFdx(P),dFdy(P));float gl=length(g);if(gl>0.&&abs(dot(g,N))<gl*.30)return 0.;float kd=floor(d3.w+.01),age=uTime-d3.y;float t;
 // most of the box around a splash is empty: one look at a blurred copy settles that before any of the detail is worked out
 if(kd<2.){vec2 u=(vec2(mod(d3.x,4.),floor(d3.x*.25))+.5+vec2(l.x,-l.y)*.47)*.25;if(textureLod(tBl,u,3.).r<.010)return 0.;}
 // up close the stain is bigger than its texture: fray the outline by a few millimetres and pull the edge back to a crisp bead
 if(kd<2.){vec2 wl=l*vec2(d0.w,d1.w),fw=fwidth(l);float mg=clamp(1.25-max(fw.x,fw.y)*250.,0.,1.);vec2 q=wl*46.+d0.xz*7.;vec2 wv=(vec2(vn2(q),vn2(q+17.3))-.5)*.016+(vec2(vn2(q*3.1),vn2(q*3.1+5.7))-.5)*.006;t=hgt(l+wv*mg/vec2(d0.w,d1.w),d3.x);float sh=smoothstep(.17,.44,t)*(.36+.64*t)*(.78+.34*vn2(wl*31.+3.));t=mix(t,sh,mg*.92);}else t=hgt(l,d3.x);
 if(kd<2.){float sp=fract(d3.w)*10.;if(d3.x>7.5&&d3.x<9.5)t*=smoothstep(0.,.16,min(age*.42,1.)*1.2-(l.x*.5+.5));else{float gr=sp>0.?clamp(age/sp,0.,1.):clamp(age*9.,0.,1.);t=max(t-(1.-gr)*.8,0.)*mix(.7,1.,gr);}wet=exp(-age*.022);}
 return t*(1.-smoothstep(.55,1.,abs(z)))*d3.z;}
`;
GLSL.decalFS=GLSL.head+GLSL.light+GLSL.recon+GLSL.decalHead+`out vec4 o;uniform sampler3D tP0,tP1;uniform vec3 uPo,uPs,uPn;uniform float uLit;
void main(){vec2 uv=gl_FragCoord.xy/uIn;float d=texelFetch(tD,ivec2(gl_FragCoord.xy),0).r;if(d<.04||d>=1.)discard;vec3 P=wpos(uv,d);vec2 l;float wet;float t=splat(P,l,wet);if(t<.03)discard;float kd=floor(d3.w+.01);
 if(kd>=2.){float m;if(kd<3.)m=clamp(t*1.25,0.,.96);else{float r=length(l);m=max(smoothstep(.30,.17,r+(t-.5)*.1)*.95,smoothstep(.62,.36,r)*t*.35);}o=vec4(0.,0.,0.,m);return;}
 vec3 U=d1.xyz,N=d2.xyz,W=cross(N,U);float a=smoothstep(.02,.16,t)*mix(.42,.965,smoothstep(.06,.62,t));float dist=length(uEye-P);vec3 V=(uEye-P)/dist;bool near=uLit>0.&&dist<11.&&t>.10;vec3 n=N;if(near){float e=.02;n=normalize(N-(U*(hgt(l+vec2(e,0.),d3.x)-hgt(l-vec2(e,0.),d3.x))+W*(hgt(l+vec2(0.,e),d3.x)-hgt(l-vec2(0.,e),d3.x)))*1.25);}
 vec3 alb=kd<.5?mix(vec3(.110,.0050,.0036),vec3(.046,.0013,.0010),smoothstep(.10,.75,t)):mix(vec3(.20,.21,.02),vec3(.09,.10,.012),smoothstep(.08,.55,t));alb*=mix(vec3(.50,.62,.62),vec3(1.),wet);float ro=mix(.62,mix(.32,.13,smoothstep(.1,.5,t)),wet);
 vec3 pc=((P+N*.25-uPo)/uPs+.5)/uPn;vec3 f=textureLod(tP0,pc,0.).rgb;f=f*f*f*16.;f*=clamp(pow(dot(f,vec3(.33,.45,.2))+.004,.36),.30,1.3);vec3 D=textureLod(tP1,pc,0.).rgb*2.-1.;float k=length(D);D/=max(k,1e-3);vec3 c=alb*f*max(.30+.55*dot(n,D)*k,.08)*1.25;
 if(near){c+=spc(n,V,D,vec3(.04),ro,max(dot(n,D),.05))*f*k*max(dot(n,D),0.)*.55*wet;float nv=max(dot(n,V),0.);int rm=0;float bd=1e9;for(int i=0;i<10;i++){vec3 q=max(max(uRmin[i]-P,P-uRmax[i]),0.);float m=dot(q,q);if(m<bd){bd=m;rm=i;}}c+=env(P,reflect(-V,n),rm,ro)*(.035+.45*pow(1.-nv,5.))*clamp(dot(f,vec3(.5)),.1,1.)*wet;c+=min(dyn(P,n,V,alb,vec3(.04)*wet,ro,vec3(0.)),vec3(9.));}
 else if(uLit>0.&&t>.06)c+=min(dyn(P,n,V,alb,vec3(0.),1.,vec3(0.)),vec3(6.));
 c=fogit(c,P);o=vec4(c*a,a);}`;
// ---- blood as a liquid: splats first add up as thickness, then one pass per pixel bends, tints and mirrors the scene behind it
GLSL.filmFS=GLSL.head+GLSL.recon+`uniform float uTime;`+GLSL.decalHead+`out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy/uIn;float d=texelFetch(tD,ivec2(gl_FragCoord.xy),0).r;if(d<.04||d>=1.)discard;vec3 P=wpos(uv,d);vec2 l;float wet;float t=splat(P,l,wet);if(t<.012)discard;float kd=floor(d3.w+.01);
 if(kd>=2.){float m;if(kd<3.)m=clamp(t*1.25,0.,.96);else{float r=length(l);m=max(smoothstep(.30,.17,r+(t-.5)*.1)*.95,smoothstep(.62,.36,r)*t*.35);}o=vec4(0.,0.,0.,m);return;}
 float h=smoothstep(.02,.95,t);h=h*(.55+.45*h);o=vec4(h,h*wet,kd>.5?h:0.,0.);}`;
GLSL.fluidFS=GLSL.head+GLSL.light+GLSL.recon+`out vec4 o;uniform sampler2D tBu,tSc;uniform vec2 uK;uniform sampler3D tP0,tP1;uniform vec3 uPo,uPs,uPn;
void main(){ivec2 ip=ivec2(gl_FragCoord.xy);vec4 b=texelFetch(tBu,ip,0);if(max(b.r,b.a)<.012)discard;vec2 uv=gl_FragCoord.xy/uIn;float d=texelFetch(tD,ip,0).r;if(d<.04||d>=1.)discard;vec3 P=wpos(uv,d);vec3 dx=dFdx(P),dy=dFdy(P),N=cross(dx,dy);float nl=length(N);vec3 V=uEye-P;float dist=length(V);V/=dist;N=nl>0.?N/nl:V;if(dot(N,V)<0.)N=-N;
 // surface of the liquid from the slope of its thickness
 vec2 px=1./vec2(textureSize(tBu,0));vec2 c0=gl_FragCoord.xy*px;float w=clamp(3.2/dist,.75,2.5);float hx=textureLod(tBu,c0+vec2(px.x*w,0.),0.).r-textureLod(tBu,c0-vec2(px.x*w,0.),0.).r,hy=textureLod(tBu,c0+vec2(0.,px.y*w),0.).r-textureLod(tBu,c0-vec2(0.,px.y*w),0.).r;hx/=2.*w;hy/=2.*w;float a11=dot(dx,dx),a12=dot(dx,dy),a22=dot(dy,dy),dt=a11*a22-a12*a12;vec3 g=vec3(0.);if(dt>1e-20)g=(dx*(a22*hx-a12*hy)+dy*(a11*hy-a12*hx))/dt;float gl=length(g);g*=min(1.,70./max(gl,1e-4));vec3 n=normalize(N-g*.021*smoothstep(26.,5.,dist));
 float h=b.r,wet=clamp(b.g/max(b.r,1e-3),0.,1.),bi=clamp(b.b/max(b.r,1e-3),0.,1.);float th=h*h*.98+h*.26;n=normalize(n+(vec3(sin(P.x*21.+2.*sin(P.z*13.)),0.,sin(P.z*19.+2.*sin(P.x*15.)))*.055+vec3(sin(P.x*61.+P.z*17.),0.,sin(P.z*57.-P.x*23.))*.012)*step(.5,N.y)*smoothstep(.2,.7,h)*wet);
 vec2 off=vec2(dot(n-N,normalize(dx)),dot(n-N,normalize(dy)))*h*wet*26./max(dist,.6);vec3 bg=textureLod(tSc,clamp(c0+off*px,px,uK-px),0.).rgb;
 vec3 T=exp(-th*mix(vec3(2.15,10.4,11.2),vec3(1.9,1.5,7.5),bi));vec3 pc=((P+N*.25-uPo)/uPs+.5)/uPn;vec3 f=textureLod(tP0,pc,0.).rgb;f=f*f*f*16.;f*=clamp(pow(dot(f,vec3(.33,.45,.2))+.004,.36),.30,1.3);vec3 D=textureLod(tP1,pc,0.).rgb*2.-1.;float k=length(D);D/=max(k,1e-3);
 float dry=1.-wet;vec3 sc=mix(mix(vec3(.0480,.0008,.0006),vec3(.0290,.0036,.0024),dry),vec3(.13,.135,.014),bi)*(1.-exp(-th*2.6));float ro=mix(.045,.42,dry*dry)+.10*(1.-smoothstep(.0,.30,h))+smoothstep(6.,22.,dist)*.12;
 vec3 c=bg*T+sc*f*max(.30+.55*dot(n,D)*k,.08)*1.25;
 // clear coat: the wet film mirrors the room, sharper where it is deep
 float cv=smoothstep(.03,.22,h),nv=max(dot(n,V),0.),fr=.055+.945*pow(1.-nv,4.6);int rm=0;float bd=1e9;for(int i=0;i<10;i++){vec3 q=max(max(uRmin[i]-P,P-uRmax[i]),0.);float m=dot(q,q);if(m<bd){bd=m;rm=i;}}
 float rk=clamp(fr*(.55+clamp(dot(f,vec3(.5)),.16,1.2))*mix(1.05,1.55,step(.5,N.y)),0.,.62)*cv*(1.-.75*dry);c+=spc(n,V,D,vec3(.05),max(ro,.10),max(dot(n,D),.05))*f*k*max(dot(n,D),0.)*2.6*cv*(1.-.75*dry)+spc(n,V,D,vec3(.06),.36,max(dot(n,D),.05))*f*k*1.5*cv*(1.-.6*dry)+env(P,reflect(-V,n),rm,ro)*mix(vec3(1.,.62,.58),vec3(.95,1.,.6),bi)*rk;
 c+=min(dyn(P,n,V,sc,vec3(.045)*(1.-.7*dry)*cv,max(ro,.07),vec3(.04,.002,.002)),vec3(12.));
 c*=1.-b.a;o=vec4(c,gpk(ro+.02,min(rk,.6)));}`;
// glass, light cones, sky, rain
GLSL.coneVS=GLSL.head+`layout(location=0)in vec3 aP;uniform mat4 uVP,uM;uniform vec3 uEye;out vec3 vP;out vec2 vK;out vec3 vN;void main(){vec4 p=uM*vec4(aP,1.);vP=p.xyz;vN=mat3(uM)*vec3(aP.x,0.,aP.z);vK=vec2(aP.y,0.);gl_Position=uVP*p;}`;
GLSL.coneFS=GLSL.head+`in vec3 vP;in vec2 vK;in vec3 vN;out vec4 o;uniform vec4 uC;uniform vec3 uEye;uniform float uMode,uTime;void main(){vec3 V=normalize(uEye-vP);float f=abs(dot(normalize(vN),V));if(uMode<.5){float a=pow(f,2.2)*pow(max(1.-vK.x,0.),1.6)*smoothstep(0.,.06,vK.x);o=vec4(uC.rgb*a*uC.a,0.);}else{float r=pow(max(1.-f,0.),2.5);float w=.5+.5*sin(vP.y*9.+uTime*1.4+vP.x*4.);o=vec4(uC.rgb*(.11+.05*w+r*.55)*uC.a+vec3(.5)*r*.15,.12+r*.35);}}`;
GLSL.skyFS=GLSL.head+`in vec2 uv;out vec4 o;uniform mat4 uIV;uniform float uTime;uniform vec4 uFog;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}float fb(vec2 p){float a=0.,k=.5;for(int i=0;i<5;i++){a+=n(p)*k;p=p*2.1+7.;k*=.5;}return a;}
void main(){vec4 q=uIV*vec4(uv*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w);float y=max(d.y,0.);vec3 c=mix(vec3(.055,.066,.09),vec3(.008,.011,.022),pow(y,.45));vec3 M=normalize(vec3(.36,.78,.51));float m=dot(d,M);vec2 u=d.xz/(d.y+.12);float cl=fb(u*1.3+uTime*.012);c+=vec3(.9,.95,1.)*smoothstep(.9993,.9996,m)*1.8;c+=vec3(.1,.12,.17)*pow(max(m,0.),40.);c=mix(c,vec3(.05,.058,.078)*(.5+cl)+vec3(.12,.13,.16)*pow(max(m,0.),12.),smoothstep(.35,.75,cl)*smoothstep(0.,.18,d.y));vec2 st=floor(d.xz/(d.y+.3)*160.);c+=step(.9975,h(st))*.35*y*(1.-smoothstep(.35,.6,cl));c=mix(uFog.rgb*.9,c,smoothstep(-.02,.28,d.y));o=vec4(c,0.);}`;
GLSL.rainVS=GLSL.head+`uniform mat4 uVP;uniform vec3 uEye;uniform float uTime;out float vA;float h(float n){return fract(sin(n)*43758.5453);}
void main(){int i=gl_VertexID/2;float k=float(gl_VertexID&1);float f=float(i);vec3 b=vec3(h(f*1.13)*34.,h(f*2.71)*16.,h(f*3.97)*34.);vec3 v=vec3(-1.1,-17.,.7);b+=v*uTime*(.8+.4*h(f*5.3));vec3 o=uEye-vec3(17.,7.,17.);vec3 p=mod(b-o,vec3(34.,16.,34.))+o;vA=(p.z>14.2&&abs(p.x)<34.&&p.z<32.)?1.:0.;p-=v*.028*k;vA*=.16*(1.-k*.6)*smoothstep(17.,6.,length(p.xz-uEye.xz));gl_Position=uVP*vec4(p,1.);if(vA<=0.)gl_Position=vec4(2.,2.,2.,1.);}`;
GLSL.rainFS=GLSL.head+`in float vA;out vec4 o;void main(){o=vec4(vec3(.55,.65,.8)*vA,0.);}`;
// ---- screen-space lighting -----------------------------------------------------------
GLSL.ign=`float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
GLSL.aoFS=GLSL.head+GLSL.recon+GLSL.face+GLSL.ign+`in vec2 uv;out vec4 o;uniform vec3 uEye;uniform vec2 uK;uniform float uPx,uFr;vec2 pk(float z){z=clamp(z/64.,0.,.9999)*255.;return vec2(floor(z)/255.,fract(z));}
void main(){vec2 u=uv*uK;float d=texture(tD,u).r;if(d<.04||d>=.99999){o=vec4(1.);return;}vec3 P=wpos(uv,d);vec3 N=face(ivec2(uv*uIn),d,P,uEye);float z=length(P-uEye);P+=N*(.004+.0012*z);float R=.75,rp=min(uPx*R/z,.22);float ph=ign(gl_FragCoord.xy+uFr*5.588)*6.2832;float s=0.;const int K=11;
 for(int i=0;i<K;i++){float a=(float(i)+.5)/float(K);float r=a*rp;float t=ph+a*6.2832*3.;vec2 q=uv+vec2(cos(t)*uIn.y/uIn.x,sin(t))*r;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue;float e=textureLod(tD,q*uK,0.).r;if(e<.04)continue;vec3 v=wpos(q,e)-P;float vv=dot(v,v),vn=dot(v,N)-.012*z*.12;float f=max(R*R-vv,0.);s+=f*f*f*max(vn/(vv+.012),0.);}
 float A=max(0.,1.-s*5.6/(pow(R,6.)*float(K)*.42)*.16);o=vec4(pow(A,1.15),pk(.06*130./(130.-(d-.04)/.96*129.94)),1.);}`;
GLSL.volFS=GLSL.head+GLSL.light+GLSL.recon+`in vec2 uv;out vec4 o;uniform sampler2DArray tN;uniform sampler3D tP0;uniform vec3 uPo,uPs,uPn;uniform vec2 uK;uniform vec4 uVo;uniform float uFr;
void main(){float d=texture(tD,uv*uK).r;vec3 P=wpos(uv,d<.04?.5:d);vec3 D=P-uEye;float L=min(d<.04?.6:length(D),24.);D=normalize(D);const int n=14;float t0=fract(52.9829189*fract(dot(gl_FragCoord.xy+uFr*5.588,vec2(.06711056,.00583715))));vec3 S=vec3(0.);float T=1.;float pt=0.;
 for(int i=0;i<n;i++){float a=(float(i)+t0)/float(n);float t=L*a*(.35+.65*a);float dt=max(t-pt,0.);pt=t;vec3 p=uEye+D*t;vec3 pc=((p-uPo)/uPs+.5)/uPn;vec3 f=textureLod(tP0,pc,0.).rgb;f=f*f*f*16.;float ns=textureLod(tN,vec3(p.xz*.09+vec2(uTime*.012,p.y*.11-uTime*.02),8.),2.).a;float yd=smoothstep(13.6,15.,p.z);float den=mix(uVo.x,uVo.y,yd)*(.25+1.5*ns)*mix(1.25,.55,clamp(p.y*.22,0.,1.));
  vec3 s=f*.16;for(int k=0;k<uLN;k++){vec3 q=uLP[k].xyz-p;float d2=dot(q,q),r=uLP[k].w;if(d2<r*r){float g=1.-d2/(r*r);s+=uLC[k].rgb*g*g/(1.+d2*.55)*.045;}}
  for(int k=0;k<uFN;k++){vec3 q=uFP[k].xyz-p;float d2=dot(q,q);if(d2>900.)continue;float dd=sqrt(d2);q/=dd;float g=coneF(k,q,dd,d2);if(g>0.){if(k==0)g*=fsh(p,vec3(0.));float ct=dot(D,-q);float ph=.30/(1.42-1.2*ct);s+=uFC[k].rgb*g*ph*uVo.z;}}
  S+=T*s*den*dt;T*=exp(-den*dt*.8);}
 o=vec4(min(S,vec3(8.)),T);}`;
GLSL.mistFS=GLSL.head+GLSL.recon+`in vec2 uv;out vec4 o;uniform highp sampler2DArray tN;uniform highp sampler3D tP0;uniform vec3 uPo,uPs,uPn,uEye;uniform vec2 uK;uniform vec4 uMi,uMc;uniform float uTime,uFr,uMs;uniform vec4 uLP[8];uniform vec4 uLC[8];uniform int uLN;uniform vec4 uFP[4];uniform vec4 uFD[4];uniform vec4 uFC[4];uniform int uFN;
void main(){float d=texture(tD,uv*uK).r;if(d<.04)discard;vec3 P=wpos(uv,d),D=P-uEye;float b=min(length(D),34.),a=0.,top=uMi.y;D=normalize(D);
 // only the slab that can hold fog
 if(uEye.y>top){if(D.y>-1e-4)discard;a=(top-uEye.y)/D.y;}else if(D.y>1e-4)b=min(b,(top-uEye.y)/D.y);if(b<a+.02)discard;
 float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+uFr*5.588,vec2(.06711056,.00583715))));j=mix(.5,j,uMs>4.5?1.:.38);vec3 S=vec3(0.);float T=1.,n=uMs;
 for(int i=0;i<7;i++){if(float(i)>=n||T<.03)break;float k=(float(i)+.25+.6*j)/n,t=a+(b-a)*k*(.35+.65*k),dt=(b-a)*(.35+1.3*k)/n;vec3 p=uEye+D*t;float y=max(p.y,0.);
  float n1=textureLod(tN,vec3(p.xz*.050+uTime*vec2(.011,.006),8.),3.).a,n2=textureLod(tN,vec3(p.xz*.155+vec2(-uTime*.021,uTime*.012+p.y*.22),8.),2.).a;
  float m=smoothstep(.36,.70,n1*.62+n2*.42+uMi.w),den=uMi.x*exp(-y*uMi.z)*(.05+1.6*m*m)*smoothstep(top,top*.5,p.y)*smoothstep(.15,1.5,t);if(den<.0012)continue;
  vec3 f=textureLod(tP0,((p-uPo)/uPs+.5)/uPn,0.).rgb;f=f*f*f*16.;vec3 s=f*mix(.155,.100,m)+uMc.rgb;
  for(int q=0;q<3;q++){if(q>=uLN)break;vec3 e=uLP[q].xyz-p;float d2=dot(e,e),r=uLP[q].w;if(d2<r*r){float g=1.-d2/(r*r);s+=min(uLC[q].rgb*(g*g/(1.+d2*.55)*.075),vec3(.7));}}
  for(int q=0;q<2;q++){if(q>=uFN)break;vec3 e=uFP[q].xyz-p;float d2=dot(e,e);e*=inversesqrt(d2+1e-4);float c=dot(-e,uFD[q].xyz);if(c>uFD[q].w)s+=uFC[q].rgb*(smoothstep(uFD[q].w,mix(uFD[q].w,1.,.7),c)*.040/(1.+d2*.022));}
  s=min(s,vec3(1.6));
  float q=exp(-den*dt);S+=T*(1.-q)*s*uMc.a;T*=q;}
 o=vec4(min(S,vec3(6.)),1.-T);}`;
GLSL.compFS=GLSL.head+GLSL.light+GLSL.recon+GLSL.face+GLSL.ign+`in vec2 uv;out vec4 o;uniform sampler2D tH,tAO,tVo;uniform mat4 uVP;uniform vec2 uK;uniform vec4 uLo,uLd;uniform float uFr,uAoK,uSsr,uVoK;
float lin(float d){return .06*130./(130.-(d-.04)/.96*129.94);}
// one low-resolution fog sample, weighted by how close its depth is to ours
void vtap(vec2 u,float z,float g,inout vec4 s,inout float w){u=clamp(u,vec2(0.),vec2(1.));float e=textureLod(tD,u*uK,0.).r;float ez=e<.04?.4:lin(e);g*=1./(.05+abs(min(ez,24.)-min(z,24.))/min(z,24.));s+=textureLod(tVo,u*uLo.zw,0.)*g;w+=g;}
void main(){ivec2 ip=ivec2(gl_FragCoord.xy);vec4 c4=texelFetch(tH,ip,0);vec3 c=c4.rgb;float d=texelFetch(tD,ip,0).r;bool vm=d<.04,sky=d>=.99999,mv=c4.a<-.5;float Gr=c4.a>.5?floor(c4.a/64.)/62.:1.,wt=c4.a>.5?mod(c4.a,64.)/62.5:0.;float z=vm?.4:lin(d);
 if(!vm&&!sky){vec3 P=wpos(uv,d);
  if(uSsr>0.&&wt>.02&&Gr<.48){vec3 V=normalize(uEye-P),N=face(ip,d,P,uEye);vec3 R=reflect(-V,N);if(R.y>-2.){float j=ign(gl_FragCoord.xy+uFr*5.588);R=normalize(R+(vec3(ign(gl_FragCoord.yx+uFr*3.1),ign(gl_FragCoord.xy*1.7+uFr*7.3),ign(gl_FragCoord.yx*1.3+uFr*2.7))-.5)*Gr*Gr*.7);
   float t=.06+.10*j,pt=0.;vec3 hit=vec3(0.);float cf=0.;for(int i=0;i<18;i++){vec3 p=P+N*.02+R*t;vec4 q=uVP*vec4(p,1.);if(q.w<=.05)break;vec2 u=q.xy/q.w*.5+.5;if(u.x<=0.||u.y<=0.||u.x>=1.||u.y>=1.)break;float e=textureLod(tD,u*uK,0.).r;if(e>=.04){float zs=lin(e),dz=q.w-zs;float th=.12+t*.18;if(dz>0.&&dz<th){float lo=pt,hi=t;for(int k=0;k<4;k++){float md=(lo+hi)*.5;vec4 y=uVP*vec4(P+N*.02+R*md,1.);vec2 uu=y.xy/y.w*.5+.5;float ee=textureLod(tD,uu*uK,0.).r;if(y.w-lin(ee)>0.){hi=md;u=uu;}else lo=md;}vec2 eg=smoothstep(vec2(0.),vec2(.1),u)*smoothstep(vec2(1.),vec2(.9),u);cf=eg.x*eg.y*smoothstep(11.,6.,t);hit=min(textureLod(tH,u*uK,0.).rgb,vec3(7.));break;}}pt=t;t+=.10+t*.32;}
   if(cf>0.){int rm=0;float bd=1e9;for(int i=0;i<10;i++){vec3 q=max(max(uRmin[i]-P,P-uRmax[i]),0.);float m=dot(q,q);if(m<bd){bd=m;rm=i;}}vec3 ev=env(P,R,rm,Gr);c+=(hit-ev)*wt*cf*smoothstep(.48,.25,Gr)*uSsr;c=max(c,vec3(0.));}}}
  // half-res ambient shadowing, weighted by depth so it does not bleed
  if(uAoK>0.){vec2 h=uLd.xy,p=uv*h-.5,b=floor(p),f=p-b;float s=0.,w=0.;
  // moving bodies have no usable history: average the full 3x3 dither cell here instead of over time
  if(mv){vec2 q0=floor(uv*h)+.5;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 u=(q0+vec2(x,y))/h;vec3 e=textureLod(tAO,u*uLo.xy,0.).rgb;float g=1./(.02+abs((e.g*255.+e.b)*.25098-min(z,64.))/z);s+=e.r*g;w+=g;}}
  else for(int i=0;i<4;i++){vec2 q=vec2(i&1,i>>1);vec2 u=(b+q+.5)/h;vec3 e=textureLod(tAO,u*uLo.xy,0.).rgb;float g=mix(1.-f.x,f.x,q.x)*mix(1.-f.y,f.y,q.y)+.02;g*=1./(.02+abs((e.g*255.+e.b)*.25098-min(z,64.))/z);s+=e.r*g;w+=g;}float A=s/w;float l=dot(c,vec3(.33));c*=mix(vec3(1.),mix(vec3(A),vec3(1.),vec3(.12,.03,.0)*(1.-A)),uAoK*(1.-smoothstep(.9,2.5,l)));}}
 if(uVoK>0.){vec2 h=uLd.zw,p=uv*h-.5,b=floor(p),f=p-b;vec4 s=vec4(0.);float w=0.;
  if(mv&&!sky){b=floor(uv*h)+.5;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)vtap((b+vec2(x,y))/h,z,1.,s,w);}
  else for(int y=0;y<2;y++)for(int x=0;x<2;x++)vtap((b+vec2(x,y)+.5)/h,z,mix(1.-f.x,f.x,float(x))*mix(1.-f.y,f.y,float(y))+.02,s,w);
  s/=w;c=c*s.a+s.rgb*uVoK;}
 o=vec4(c,1.);}`;
// temporal accumulation that also upsamples: jittered low-res input, full-res history
GLSL.taaFS=GLSL.head+GLSL.recon+`in vec2 uv;out vec4 o;uniform sampler2D tC,tHi,tH;uniform mat4 uPV;uniform vec2 uTI,uJ,uRes;uniform float uHOn,uUp;
vec3 toY(vec3 c){c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 frY(vec3 y){vec3 c=vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z);c=max(c,0.);return c/max(1.-max(c.r,max(c.g,c.b)),1e-3);}
void main(){vec2 ip=uv*uIn;vec2 c0=floor(ip+uJ);vec3 s=vec3(0.),m1=vec3(0.),m2=vec3(0.);float w=0.,wm=0.,dm=2.;vec2 dp=c0;ivec2 mx=ivec2(uIn)-1;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(ivec2(c0)+ivec2(x,y),ivec2(0),mx);vec3 c=texelFetch(tC,q,0).rgb;if(!(dot(c,c)>=0.))c=vec3(0.);c=toY(min(c,vec3(60.)));vec2 e=vec2(q)+.5-uJ-ip;float g=exp(-dot(e,e)*uUp);s+=c*g;w+=g;wm=max(wm,g);m1+=c;m2+=c*c;float d=texelFetch(tD,q,0).r;if(d<dm){dm=d;dp=vec2(q);}}
 s/=w;m1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,0.));bool vm=dm<.04;bool dy=!vm&&texelFetch(tH,ivec2(dp),0).a<-.5;vec2 hu=uv;if(!vm){vec3 P=wpos((dp+.5)/uIn,dm);vec4 q=uPV*vec4(P,1.);vec4 a=uPV*vec4(P,1.);hu=a.xy/a.w*.5+.5+(uv-(dp+.5-uJ)/uIn);}
 float al=mix(.05,.11,wm);if(vm)al=max(al,.22);if(dy)al=max(al,.17);
 if(uHOn<.5||hu.x<0.||hu.y<0.||hu.x>1.||hu.y>1.){o=vec4(frY(s),1.);return;}
 // sharp history fetch (Catmull-Rom, five taps)
 vec2 hp=hu*uRes,tc=floor(hp-.5)+.5,f=hp-tc,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,p0=(tc-1.)/uRes,p3=(tc+2.)/uRes,p12=(tc+w2/w12)/uRes;
 vec4 h=vec4(texture(tHi,vec2(p12.x,p0.y)).rgb,1.)*(w12.x*w0.y)+vec4(texture(tHi,vec2(p0.x,p12.y)).rgb,1.)*(w0.x*w12.y)+vec4(texture(tHi,p12).rgb,1.)*(w12.x*w12.y)+vec4(texture(tHi,vec2(p3.x,p12.y)).rgb,1.)*(w3.x*w12.y)+vec4(texture(tHi,vec2(p12.x,p3.y)).rgb,1.)*(w12.x*w3.y);
 vec3 H=max(h.rgb/h.a,0.);if(!(dot(H,H)>=0.))H=frY(s);H=toY(H);float gm=vm||dy?1.05:1.3;vec3 r=H-m1,u=r/(sd*gm+.002);float k=max(abs(u.x),max(abs(u.y),abs(u.z)));if(k>1.)H=m1+r/k;
 vec2 mv=(hu-uv)*uRes;al=mix(al,min(al*1.6,.3),clamp(length(mv)*.05,0.,1.));o=vec4(frY(mix(H,s,al)),1.);}`;
GLSL.casFS=GLSL.head+`in vec2 uv;out vec4 o;uniform sampler2D tS;uniform vec2 uT;uniform float uSharp;void main(){vec3 e=texture(tS,uv).rgb;vec3 b=texture(tS,uv+vec2(0.,-uT.y)).rgb,d=texture(tS,uv+vec2(-uT.x,0.)).rgb,f=texture(tS,uv+vec2(uT.x,0.)).rgb,h=texture(tS,uv+vec2(0.,uT.y)).rgb;vec3 mn=min(e,min(min(b,d),min(f,h))),mx=max(e,max(max(b,d),max(f,h)));vec3 a=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-3),0.,1.));vec3 w=a*(-1./mix(8.,5.,uSharp));o=vec4(clamp((e+(b+d+f+h)*w)/(1.+4.*w),0.,1.),1.);}`;
// ---- post ---------------------------------------------------------------------------
GLSL.octFS=GLSL.head+`in vec2 uv;out vec4 o;uniform samplerCube tC;void main(){vec2 f=uv*2.-1.;vec3 d=vec3(f.x,1.-abs(f.x)-abs(f.y),f.y);if(d.y<0.){vec2 s=vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.);d.xz=(1.-abs(d.zx))*s;}o=vec4(min(textureLod(tC,normalize(d),0.).rgb,vec3(12.)),1.);}`;
GLSL.downFS=GLSL.head+`in vec2 uv;out vec4 o;uniform sampler2D tS;uniform vec2 uT,uK;uniform float uTh;void main(){vec2 u=uv*uK;vec2 m=uK-uT;
#define S(a,b) texture(tS,min(u+uT*vec2(a,b),m)).rgb
vec3 c=S(0.,0.)*.25+(S(-1.,-1.)+S(1.,-1.)+S(-1.,1.)+S(1.,1.))*.125+(S(-2.,0.)+S(2.,0.)+S(0.,-2.)+S(0.,2.))*.0625;if(uTh>0.){if(!(dot(c,c)<1e9))c=vec3(0.);c=min(c,vec3(24.));float l=max(c.r,max(c.g,c.b));c*=max(l-uTh,0.)/(l+.25);}o=vec4(c,1.);}`;
GLSL.upFS=GLSL.head+`in vec2 uv;out vec4 o;uniform sampler2D tS;uniform vec2 uT;uniform float uA;void main(){
#define S(a,b) texture(tS,uv+uT*vec2(a,b)).rgb
o=vec4((S(0.,0.)*4.+(S(1.,0.)+S(-1.,0.)+S(0.,1.)+S(0.,-1.))*2.+S(1.,1.)+S(-1.,1.)+S(1.,-1.)+S(-1.,-1.))/16.*uA,1.);}`;
GLSL.finalFS=GLSL.head+`in vec2 uv;out vec4 o;uniform sampler2D tH,tB,tBl;uniform vec3 uGs;uniform vec2 uK,uT;uniform vec4 uFx;uniform vec4 uFx2;uniform float uTime,uExpo,uBl,uCA;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 c=uv-.5;float r2=dot(c,c);float bd=0.;vec2 dv=vec2(0.);if(uGs.x>.01){vec2 a=vec2(uGs.z,1.)*c*1.05;float s=uGs.y;for(int i=0;i<2;i++){float fi=float(i);vec2 q=a*(1.-.35*fi)+vec2(fract(s*3.7+fi*.41)-.5,fract(s*5.3+fi*.73)-.5)*.5;vec2 k=clamp(q+.5,.02,.98);float t=textureLod(tBl,(vec2(1.+fi,3.)+k)*.25,.5).r;vec2 e=vec2(.005,0.);float mk=smoothstep(.17,.40,r2*(1.6-.5*fi)+.05);vec2 b0=(vec2(1.+fi,3.)+k)*.25;e*=1.3;vec2 sl=.55*vec2(textureLod(tBl,b0+e.xy,4.).r-textureLod(tBl,b0-e.xy,4.).r,textureLod(tBl,b0+e.yx,4.).r-textureLod(tBl,b0-e.yx,4.).r);dv+=sl*mk;bd=max(bd,smoothstep(.20,.52,t)*(.28+.55*t)*mk);}float fd=smoothstep(0.,.5,uGs.x);bd*=fd;dv*=fd;}
 vec2 u=clamp(uv+dv*smoothstep(.02,.3,bd)*.16,vec2(0.),vec2(1.))*uK,m=uK-uT;float ca=uCA+uFx.x*.004+uFx.z*.003;vec3 h;if(ca>0.){vec2 d=c*r2*ca*4.*uK;h=vec3(texture(tH,min(u+d,m)).r,texture(tH,u).g,texture(tH,max(u-d,vec2(0.))).b);}else h=texture(tH,u).rgb;
 if(!(dot(h,h)<1e9))h=vec3(0.);vec3 b=texture(tB,uv).rgb;h=h+b*uBl;h*=uExpo;float l=dot(h,vec3(.3,.59,.11));h=mix(h,vec3(l),uFx.y*.65);h=mix(h,l*vec3(.75,.95,1.25)*1.12,uFx.z*.55);h=aces(h);{float q=dot(h,vec3(.3,.59,.11));h=mix(vec3(q),h,.80);}
 h=pow(h,vec3(1./2.2));h=mix(h,h*h*(3.-2.*h),.42);float sl=dot(h,vec3(.33));h+=mix(vec3(-.008,.002,.008),vec3(.010,.005,-.010),sl)*.8;h*=1.-r2*(.72+uFx.y*.9+uFx.z*.4);
 if(uFx.x>.004||uFx.y>.004){vec2 q=c*vec2(1.25,.95);float n1=textureLod(tBl,(vec2(1.,3.)+fract(q+.5)*.96+.02)*.25,1.).r,n2=textureLod(tBl,(vec2(2.,3.)+fract(q.yx*1.4+.37)*.96+.02)*.25,1.5).r;float e=r2*2.15+(n1-.32)*.62+(n2-.32)*.36,a=max(uFx.x,uFx.y*1.6),w=smoothstep(.96-.62*a,1.30-.42*a,e+.16*a),rim=smoothstep(.0,.5,w)*smoothstep(1.,.45,w);h=mix(h,h*vec3(.62,.045,.035)+vec3(.115,.0015,.001)*(.35+.65*n1),w*clamp(a*1.9,0.,.94));h+=vec3(.20,.012,.008)*rim*a*.55;}h=mix(h,vec3(.25,.85,.4)*(.3+h),clamp(uFx.w*smoothstep(.1,.6,r2),0.,.5));h=mix(h,vec3(.55,.8,.1)*(.3+h),clamp(uFx2.x*smoothstep(.02,.5,r2),0.,.7));h=mix(h,vec3(1.),uFx2.y);if(bd>.004){h*=exp(-bd*vec3(.35,3.6,3.9));vec3 gn=normalize(vec3(dv*vec2(1.,-1.)*7.,1.));h+=vec3(1.,.93,.88)*(pow(max(dot(gn,normalize(vec3(-.42,-.60,.68))),0.),26.)*.85+.05*(1.-gn.z))*smoothstep(.03,.25,bd);}
 float g=fract(sin(dot(uv*vec2(1231.,917.)+fract(uTime)*37.,vec2(12.9898,78.233)))*43758.5453);h+=(g-.5)*.020*(1.-sl*.6);o=vec4(h,dot(h,vec3(.3,.59,.11)));}`;
GLSL.fxaaFS=GLSL.head+`in vec2 uv;out vec4 o;uniform sampler2D tS;uniform vec2 uT;uniform float uSharp;void main(){vec4 M=texture(tS,uv);float n=texture(tS,uv+vec2(0,-uT.y)).a,s=texture(tS,uv+vec2(0,uT.y)).a,e=texture(tS,uv+vec2(uT.x,0)).a,w=texture(tS,uv+vec2(-uT.x,0)).a;float mn=min(M.a,min(min(n,s),min(e,w))),mx=max(M.a,max(max(n,s),max(e,w))),rg=mx-mn;
 if(rg<max(.04,mx*.13)){vec3 b=(texture(tS,uv+vec2(uT.x,uT.y)).rgb+texture(tS,uv-vec2(uT.x,uT.y)).rgb+texture(tS,uv+vec2(uT.x,-uT.y)).rgb+texture(tS,uv+vec2(-uT.x,uT.y)).rgb)*.25;o=vec4(M.rgb+(M.rgb-b)*uSharp,1.);return;}
 float nw=texture(tS,uv-uT).a,se=texture(tS,uv+uT).a,ne=texture(tS,uv+vec2(uT.x,-uT.y)).a,sw=texture(tS,uv+vec2(-uT.x,uT.y)).a;vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));float rd=max((nw+ne+sw+se)*.03125,.0078),rc=1./(min(abs(d.x),abs(d.y))+rd);d=clamp(d*rc,-8.,8.)*uT;vec3 a=.5*(texture(tS,uv+d*(1./3.-.5)).rgb+texture(tS,uv+d*(2./3.-.5)).rgb);vec4 b4=texture(tS,uv-d*.5),b5=texture(tS,uv+d*.5);vec3 b=a*.5+.25*(b4.rgb+b5.rgb);float lb=dot(b,vec3(.3,.59,.11));o=vec4(lb<mn||lb>mx?a:b,1.);}`;
// ---- Safe mode: short programs of their own, for a card that could not cope with the ones above -----------------
GLSL.lite=`
uniform vec3 uEye;uniform vec4 uLP[8];uniform vec4 uLC[8];uniform int uLN;uniform vec4 uFP[4];uniform vec4 uFD[4];uniform vec4 uFC[4];uniform int uFN;uniform vec4 uFog;uniform vec2 uFog2;
vec3 fogit(vec3 c,vec3 P){vec3 d=P-uEye;float l=length(d);float f=1.-exp(-l*uFog.w*(.45+.9*max(0.,1.-max(P.y,0.)*uFog2.y)));return mix(c,uFog.rgb,clamp(f,0.,.92));}
vec3 lamp(int i,vec3 P,vec3 N){if(i>=uLN)return vec3(0.);vec3 q=uLP[i].xyz-P;float d2=dot(q,q),r=uLP[i].w,f=max(1.-d2/(r*r),0.);return uLC[i].rgb*(f*f/(1.+d2*.55)*max(dot(N,q)*inversesqrt(d2+1e-4)*.8+.2,0.));}
vec3 torch(int i,vec3 P,vec3 N){if(i>=uFN)return vec3(0.);vec3 q=uFP[i].xyz-P;float d2=dot(q,q);q*=inversesqrt(d2+1e-4);float s=smoothstep(uFD[i].w,mix(uFD[i].w,1.,.6),dot(-q,uFD[i].xyz));return uFC[i].rgb*(s*max(dot(N,q),0.)/(1.+d2*.022));}
vec3 lamps(vec3 P,vec3 N){return lamp(0,P,N)+lamp(1,P,N)+lamp(2,P,N)+torch(0,P,N)+torch(1,P,N);}
`;
GLSL.worldLite=GLSL.head+GLSL.lite+`in vec3 vP,vN;flat in int vM,vR;in vec2 vL,vU;in vec4 vT,vV;out vec4 o;uniform sampler2DArray tA;uniform sampler2D tLM,tSign;
const float SC[24]=float[24](.25,.333,.5,1.,.5,.5,.5,.25,.5,.5,.75,.5,1.,1.,1.,1.,1.,1.,.4,1.,1.,1.,1.,1.);
void main(){vec3 N=normalize(vN),an=abs(N);vec2 u=an.y>max(an.x,an.z)?vP.xz:an.x>an.z?vP.zy:vP.xy;u*=SC[vM];vec2 ux=dFdx(u),uy=dFdy(u);
 vec4 a=textureGrad(tA,vec3(u,float(min(vM,18))),ux,uy),s=texture(tSign,vU);vec3 t=vV.a>.5?textureLod(tLM,vL,0.).rgb:vV.rgb;vec3 e=t*t*t*8.;e*=clamp(pow(dot(e,vec3(.5,.7,.3))+.004,.42),.18,1.35);
 vec3 alb=a.rgb*a.rgb*1.55*vT.rgb,gl=vec3(0.);float al=1.;if(vM>=20){if(vM==22){alb=vec3(0.);gl=vT.rgb*(vT.a*5.2+.03);}else if(vM==23)alb=vT.rgb*vec3(.10,.17,.16);else{alb=s.rgb*s.rgb*vT.rgb;gl=alb*vT.a*4.2;if(vM==21){al=s.a;if(al<.03)discard;alb*=mix(.9,.24,step(.12,s.r-s.g));}}}
 o=vec4(fogit(alb*(e*1.05+lamps(vP,N))+gl,vP)*al,al);}`;
GLSL.figLite=`in vec3 vP,vN,vBP,vBN;in vec4 vC,vMt;flat in vec4 vA,vF,vG,vH;flat in int vWb;in float vE,vGore;out vec4 o;uniform sampler2D tB;uniform sampler3D tP0;uniform vec3 uPo,uPs,uPn;uniform float uVM;
vec3 fin(vec3 alb,vec3 ec){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<-.35)N=-N;float wd=-9.;int wc=min(int(vH.x+.5),6);for(int i=0;i<wc;i++){vec4 w=texelFetch(tB,ivec2((vWb+i)&255,(vWb+i)>>8),0);wd=max(wd,1.-length(vBP-w.xyz)/w.w);}
 alb=mix(alb,vec3(.075,.006,.005),max(smoothstep(-.35,.1,wd),max(smoothstep(.02,.35,vGore),clamp(vH.y*.6,0.,.75))));alb=mix(alb,vec3(.42,.6,.78),vG.y*.6);alb*=1.-.72*vG.x;
 vec3 f=textureLod(tP0,((vP+N*.25-uPo)/uPs+.5)/uPn,0.).rgb;f=f*f*f*16.;f*=clamp(pow(dot(f,vec3(.33,.45,.2))+.004,.36),.30,1.3);float fr=1.-max(dot(N,V),0.);fr*=fr;
 vec3 c=alb*(f*(.55+.35*N.y)*vC.a+lamps(vP,N))+f*fr*.012;c+=(vA.z>0.?vec3(1.,.09,.04)*vA.z:ec)*vE*(vF.a==0.?0.:1.)*2.3*abs(vG.w);c+=vec3(1.,.32,.22)*vA.w*(.02+.22*fr)+vec3(1.,.26,.04)*vG.x*.35;c=mix(c,vec3(.12,.4,.55)*fr,vG.z*.8);if(vA.y>0.)c+=vec3(1.,.2,.12)*vA.y*(fr*1.4+.05);return uVM>0.?c:fogit(c,vP);}
`;
GLSL.modelLite=GLSL.head+GLSL.lite+GLSL.figLite+`uniform sampler2DArray tA;uniform float uStat;
void main(){if(!(dot(vN,vN)>1e-6))discard;vec3 an=abs(vBN),bp=vBP*vF.w;int L=vMt.w>max(vMt.x,max(vMt.y,vMt.z))?15:vMt.z>max(vMt.x,vMt.y)?14:vMt.y>vMt.x?13:12;float sc=uStat>0.?1.15:4.;vec2 u=(an.x>max(an.y,an.z)?bp.zy:an.y>an.z?bp.xz:bp.xy)*sc;vec3 t=textureGrad(tA,vec3(u,float(L)),dFdx(u),dFdy(u)).rgb;t*=t;if(L==13)t=mix(t,vec3(.25),.7);vec3 b=vC.rgb*vC.rgb;o=vec4(fin(min(b*t*4.*vF.rgb,vec3(.95)),b),1.);}`;
GLSL.bodyLite=GLSL.head+GLSL.lite+GLSL.figLite+`in vec2 vU;uniform sampler2D tC;
void main(){if(!(dot(vN,vN)>1e-6))discard;vec3 c0=texture(tC,vU).rgb;c0*=c0;o=vec4(fin(c0*vF.rgb*.45,c0/(max(c0.r,max(c0.g,c0.b))+.02)),1.);}`;
GLSL.decalLite=GLSL.head+`uniform vec3 uEye;`+GLSL.recon+`flat in vec4 d0,d1,d2,d3;uniform sampler2D tBl;out vec4 o;uniform float uTime;
void main(){float d=texelFetch(tD,ivec2(gl_FragCoord.xy),0).r;if(d<.04||d>=1.)discard;vec3 r=wpos(gl_FragCoord.xy/uIn,d)-d0.xyz,W=cross(d2.xyz,d1.xyz);vec2 l=vec2(dot(r,d1.xyz)/d0.w,dot(r,W)/d1.w);if(max(abs(l.x),abs(l.y))>1.||abs(dot(r,d2.xyz))>d2.w)discard;
 vec2 u=(vec2(mod(d3.x,4.),floor(d3.x*.25))+.5+vec2(l.x,-l.y)*.488)*.25;float t=textureLod(tBl,u,0.).r*d3.z*clamp((uTime-d3.y)*9.,0.,1.),a=smoothstep(.03,.3,t)*.92;float k=floor(d3.w+.01);o=vec4((k<.5?vec3(.012,.0009,.0008):k<1.5?vec3(.03,.032,.004):vec3(.002))*a,a);}`;
