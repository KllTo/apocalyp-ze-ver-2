// Small math kit. Matrices are column-major Float32Array(16).
const M4={
 persp(o,fov,asp,n,f){const t=1/Math.tan(fov/2);o.fill(0);o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o},
 ortho(o,s,n,f){o.fill(0);o[0]=1/s;o[5]=1/s;o[10]=2/(n-f);o[14]=(f+n)/(n-f);o[15]=1;return o},
 mul(o,a,b){for(let c=0;c<4;c++){const x=b[c*4],y=b[c*4+1],z=b[c*4+2],w=b[c*4+3];for(let r=0;r<4;r++)o[c*4+r]=a[r]*x+a[4+r]*y+a[8+r]*z+a[12+r]*w}return o},
 // view from eye with forward f (unit) and up hint
 look(o,e,fx,fy,fz,ux=0,uy=1,uz=0){let sx=fy*uz-fz*uy,sy=fz*ux-fx*uz,sz=fx*uy-fy*ux;const l=1/(Math.hypot(sx,sy,sz)||1);sx*=l;sy*=l;sz*=l;const vx=sy*fz-sz*fy,vy=sz*fx-sx*fz,vz=sx*fy-sy*fx;o[0]=sx;o[4]=sy;o[8]=sz;o[1]=vx;o[5]=vy;o[9]=vz;o[2]=-fx;o[6]=-fy;o[10]=-fz;o[3]=o[7]=o[11]=0;o[12]=-(sx*e[0]+sy*e[1]+sz*e[2]);o[13]=-(vx*e[0]+vy*e[1]+vz*e[2]);o[14]=fx*e[0]+fy*e[1]+fz*e[2];o[15]=1;return o},
 inv(o,m){const a=m,b=new Array(16);const s0=a[0]*a[5]-a[4]*a[1],s1=a[0]*a[6]-a[4]*a[2],s2=a[0]*a[7]-a[4]*a[3],s3=a[1]*a[6]-a[5]*a[2],s4=a[1]*a[7]-a[5]*a[3],s5=a[2]*a[7]-a[6]*a[3],c5=a[10]*a[15]-a[14]*a[11],c4=a[9]*a[15]-a[13]*a[11],c3=a[9]*a[14]-a[13]*a[10],c2=a[8]*a[15]-a[12]*a[11],c1=a[8]*a[14]-a[12]*a[10],c0=a[8]*a[13]-a[12]*a[9];const d=1/(s0*c5-s1*c4+s2*c3+s3*c2-s4*c1+s5*c0);
  b[0]=(a[5]*c5-a[6]*c4+a[7]*c3)*d;b[1]=(-a[1]*c5+a[2]*c4-a[3]*c3)*d;b[2]=(a[13]*s5-a[14]*s4+a[15]*s3)*d;b[3]=(-a[9]*s5+a[10]*s4-a[11]*s3)*d;b[4]=(-a[4]*c5+a[6]*c2-a[7]*c1)*d;b[5]=(a[0]*c5-a[2]*c2+a[3]*c1)*d;b[6]=(-a[12]*s5+a[14]*s2-a[15]*s1)*d;b[7]=(a[8]*s5-a[10]*s2+a[11]*s1)*d;b[8]=(a[4]*c4-a[5]*c2+a[7]*c0)*d;b[9]=(-a[0]*c4+a[1]*c2-a[3]*c0)*d;b[10]=(a[12]*s4-a[13]*s2+a[15]*s0)*d;b[11]=(-a[8]*s4+a[9]*s2-a[11]*s0)*d;b[12]=(-a[4]*c3+a[5]*c1-a[6]*c0)*d;b[13]=(a[0]*c3-a[1]*c1+a[2]*c0)*d;b[14]=(-a[12]*s3+a[13]*s1-a[14]*s0)*d;b[15]=(a[8]*s3-a[9]*s1+a[10]*s0)*d;for(let i=0;i<16;i++)o[i]=b[i];return o}};
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,sat=v=>v<0?0:v>1?1:v,smooth=(a,b,v)=>{v=sat((v-a)/(b-a));return v*v*(3-2*v)};
const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const angD=(a,b)=>{let d=(b-a)%6.283185307;if(d>3.14159265)d-=6.283185307;if(d<-3.14159265)d+=6.283185307;return d};
const rand=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),irand=n=>Math.floor(Math.random()*n),pickOf=a=>a[irand(a.length)];
// deterministic value noise for sway
const n1=(t,s=0)=>{const i=Math.floor(t),f=t-i,h=k=>{const x=Math.sin((k+s*57.3)*127.1)*43758.5453;return(x-Math.floor(x))*2-1},u=f*f*(3-2*f);return h(i)+(h(i+1)-h(i))*u};
