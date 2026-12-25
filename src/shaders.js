import * as THREE from 'three';
import { HAZARD } from './config.js';
const col = h => new THREE.Color(h);
export const U = { // shared by everything drawn in the world
  uT: { value: 0 }, uFogA: { value: col(0) }, uFogB: { value: col(0) }, uFogD: { value: 0.001 }, uSun: { value: new THREE.Vector3(-0.42, 0.34, -0.84).normalize() }, uSunC: { value: col(0) }, uAmb: { value: col(0) },
  uN1: { value: col(0) }, uN2: { value: col(0) }, uBn: { value: 0 }, uWarm: { value: col(0xffd9a0) }, uCool: { value: col(0xbfe4ff) }, uWin: { value: 1 }, uHaz: { value: col(HAZARD) }, uFac: { value: null }, uAtlas: { value: null }, uNoise: { value: null }, uFloor: { value: -1e9 },
  uCamR: { value: new THREE.Vector3() }, uCamU: { value: new THREE.Vector3() }, uCamF: { value: new THREE.Vector3() }, uStream: { value: 0 }, uAim: { value: new THREE.Vector3() }, uLens: { value: new THREE.Vector4() },
};
export const LENS_FROM = 130, LENS_TO = 240; // metres below the ring
const COMMON = `
precision highp float; precision highp sampler2DArray;
uniform float uT,uFogD,uBn,uWin,uFloor,uStream; uniform vec3 uFogA,uFogB,uSun,uSunC,uAmb,uN1,uN2,uWarm,uCool,uHaz; uniform sampler2D uAtlas,uNoise; uniform sampler2DArray uFac;
varying vec3 vW;
float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec3 fogC(vec3 d){ return mix(uFogB,uFogA,smoothstep(-1.,.15,d.y)); }
vec3 hzC(float d,vec3 V,float k){ float side=length(vW.xz-cameraPosition.xz); return mix(mix(uHaz*k,mix(uHaz*1.05,fogC(V),.07),smoothstep(240.,650.,d)),uHaz*.3+fogC(V)*.1,.7*smoothstep(40.,75.,side)*smoothstep(60.,120.,d)); } // hazards stay red through the fog when they are in your way, and calm down off to the side
vec3 hzFace(vec3 c,vec2 p,float d){ float s=smoothstep(.42,.5,abs(fract((p.x+p.y)/13.)-.5)*1.); return mix(c,uHaz*(.13+.2*s*min(1.,260./d)),.72); } // the whole face of a hazard, not only its edge
float far(float d){ return mix(1.,.38,smoothstep(50.,240.,d)); } // city lights dim with distance, so the route ahead stands out
float shade(vec3 n){ // long tower shadows thrown across everything by the low sun
  vec3 r=normalize(vec3(-uSun.z,0.,uSun.x)); vec2 p=vec2(dot(vW,r),dot(vW,cross(uSun,r))); float i=floor(p.x/23.), f=fract(p.x/23.); float h=hh(vec2(i,3.)), k=fract((p.y+h*400.)/(210.+h*160.)); float s=smoothstep(.0,.02,k)*smoothstep(.52+h*.2,.5+h*.2,k)*smoothstep(0.,.03,f)*smoothstep(1.,.97,f)*step(.3,h); return 1.-.8*s; }
float fogF(float d,float k){ return 1.-exp(-pow(d*uFogD*k,1.35)); }
vec3 bounce(float s){ float a=.5+.5*sin(vW.y*.023+vW.x*.031+s*6.), b=.5+.5*sin(vW.y*.041-vW.z*.037+s*9.); return mix(uN1,uN2,a)*uBn*(.25+.75*b*b); }
`;
const ROT = `vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }`;
const LENS = `uniform vec4 uLens; uniform vec3 uCamR,uCamU,uCamF;
void lens(){ if(uLens.z<=0.) return; vec3 V=vW-cameraPosition; vec2 q=vec2(dot(V,uCamR),dot(V,uCamU))/max(.1,dot(V,uCamF))-uLens.xy; float k=smoothstep(1.,.88,length(q)/uLens.z)*smoothstep(${LENS_FROM.toFixed(1)},${LENS_TO.toFixed(1)},uLens.w-vW.y); vec3 c=gl_FragColor.rgb; float m=max(c.g,c.b); if(c.r>m) gl_FragColor.r=mix(c.r,m*1.05,k*.92); }
`; // seen through the target ring, red that is still far below it loses its colour: only what you could reach soon after the ring stays red
const mat = (vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...(o.uniforms || {}) }, vertexShader: vs, fragmentShader: COMMON + (o.p || o.uniforms ? '' : LENS) + fs.replace('void main(){', 'void main0(){') + '\nvoid main(){ main0(); ' + (o.p || o.uniforms ? '' : 'lens(); ') + 'gl_FragColor=clamp(gl_FragColor,0.,16.); }', // nothing may leave with an impossible brightness
  ...(o.p || {}) });
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide };
const BLEND = { transparent: true, depthWrite: false, side: THREE.DoubleSide };

export const M = {
  bldg: round => mat((round ? '#define ROUND\n' : '') + `
attribute vec3 iPos,iH,iC; attribute vec4 iP; varying vec3 vW,vL,vN,vC; varying vec3 vH; varying vec4 vP;
void main(){ vL=position*iH; vW=vL+iPos; vN=normal; vC=iC; vP=iP; vH=iH; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, (round ? '#define ROUND\n' : '') + `
varying vec3 vL,vN,vC,vH; varying vec4 vP;
void main(){
  vec3 nN=normalize(vN);
  if(vW.y<uFloor) discard;
  vec3 V=vW-cameraPosition; float dist=length(V); V/=dist; vec3 c,e=vec3(0.); float red=0.; float sh=shade(nN);
  float sun=max(dot(nN,uSun),0.)*sh, w=max(.42,dist*(vN.y>.5?.0062:.0036));
  if(abs(nN.y)<.5){
    #ifdef ROUND
    float u=atan(vL.z,vL.x)*vH.x;
    #else
    float u=abs(nN.x)>.5?vL.z:vL.x;
    #endif
    vec2 uv=vec2(u,vW.y)/24.+floor(vP.w*8.)*vec2(.125,.25); vec4 t=texture(uFac,vec3(uv,vP.x));
    float big=texture2D(uNoise,uv*.031+vP.w).r;
    c=vC*t.a*(uAmb*(.75+.5*big)+uSunC*sun)+vC*t.a*bounce(vP.w);
    vec3 R=reflect(V,nN); float fr=.22+.78*pow(max(0.,1.-abs(dot(V,nN))),4.);
    vec3 rf=fogC(R)*(.55+.5*big)+uSunC*pow(max(dot(R,uSun),0.),40.)*5.*sh;
    c=mix(c,rf*(.35+.65*uAmb),t.r*fr*.8);
    float on=smoothstep(1.-vP.y-.15,1.-vP.y+.15,big*1.3);
    e=mix(uCool,uWarm,step(.4,t.b))*t.g*(.25+.75*on)*uWin;
    float nd=smoothstep(80.,20.,dist); if(nd>0.){ // close up: panel seams, blinds and railings
      vec2 mm=vec2(u,vW.y), cell=mm/vec2(1.5,1.); vec2 aa=fwidth(cell); float ok=nd*(1.-smoothstep(.15,.45,max(aa.x,aa.y))); vec2 pp=abs(fract(cell)-.5); float seam=step(.45,max(pp.x,pp.y)), pan=hh(floor(cell)+7.);
      c*=1.-ok*(.35*seam+.3*(pan-.5)); e*=1.-ok*.55*step(.5,fract(cell.y*3.))*step(.35,hh(floor(mm/3.))); float rl=fract(vW.y/9.); c=mix(c,c*.35,nd*step(rl,.05)); c+=vC*(uAmb+uSunC*sun)*.5*nd*step(.05,rl)*step(rl,.075); }
    float strip=smoothstep(.35,.2,abs(abs(u)-(abs(nN.x)>.5?vH.z:vH.x)+1.4)); // light running down the corners
    float run=pow(fract(vW.y*.004+uT*.22+vP.w),14.);
    e+=mix(uN1,uN2,step(.5,vP.w))*strip*(.18+2.2*run)*step(.45,fract(vP.w*7.3))*min(1.,60./dist);
    float top=vH.y-vL.y; if(vP.z>.5){ red=step(top,w*1.8); float b=smoothstep(3.5,8.,top); c=mix(uHaz*.12,c,b); e*=b; float sc=(u+vW.y)/4.4; red=max(red,step(top,3.4)*step(.5,fract(sc))*(.6*min(1.,150./dist))*smoothstep(.6,.2,fwidth(sc))); } // a plain dark band under the red edge
  } else {
    vec2 g=abs(fract(vL.xz/6.)-.5); float grid=step(.47,max(g.x,g.y)); c=vC*mix(.42,.3,grid)*(uAmb+uSunC*max(uSun.y,0.)*1.6)+vC*.3*bounce(vP.w);
    float ed=min(vH.x-abs(vL.x),vH.z-abs(vL.z)); c*=.55+.45*sh; if(vP.z>.5&&nN.y>0.){ c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.4,.42,.5),.85); /* roofs you can hit are dark, so their red edge stands out */ c=hzFace(c,vL.xz,dist); red=step(ed,w*1.5); float hz=step(ed,w*1.5+2.4)*step(.5,fract((vL.x+vL.z)/4.4)); red=max(red,hz*.5*min(1.,220./dist)); }
  }
  e*=far(dist); float f=fogF(dist,1.); if(vP.z>.5&&nN.y>.5) f=max(f*.35,smoothstep(230.,620.,dist)*.62); vec3 o=mix(c+e*.0,fogC(V),f)+e*(1.-f*.8);
  o=mix(o,mix(hzC(dist,V,1.5),fogC(V),smoothstep(230.,620.,dist)*.55),red);
  gl_FragColor=vec4(o,1.);
}`),
  solid: cyl => mat(`
attribute vec3 iPos,iH,iC; attribute vec4 iQ,iP; varying vec3 vW,vL,vN,vC,vF,vH; varying vec4 vP; uniform vec3 uAim; ${ROT}
void main(){ float kk=iP.w>.95&&iP.w<1.5?pow(iC.r<.5?smoothstep(12.,40.,length(iPos-cameraPosition)):smoothstep(5.,17.,length(iPos-cameraPosition)),1.6)*smoothstep(165.,115.,length(iPos-cameraPosition))*(iC.r<.5?smoothstep(12.,7.5,length(iPos.xz-uAim.xz)):iP.x>.6?1.-1.25*max(0.,iP.w-1.):1.):1.; /* mint wall marks show only where the ring is */ vL=position*iH*kk; /* gold and mint marks thin out as you pass */ vF=normal; vW=rot(iQ,vL)+iPos; vN=rot(iQ,normalize(normal/iH)); vC=iC; vP=iP; vH=iH; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `
varying vec3 vL,vN,vC,vF,vH; varying vec4 vP;
void main(){
  if(vW.y<uFloor) discard;
  vec3 V=vW-cameraPosition; float dist=length(V); V/=dist; vec3 N=normalize(vN);
  float sun=max(dot(N,uSun),0.)*shade(N), red=0., w=max(.3,dist*(N.y>.5?.0055:.0034));
  vec3 c=vC*(uAmb*(.7+.3*N.y)+uSunC*sun)+vC*bounce(vP.z)*1.2;
  float a_=9., b_=9.; ${cyl ? `float rim=pow(max(0.,1.-abs(dot(V,N))),3.); c+=fogC(reflect(V,N))*rim*.35;
  float seam=smoothstep(.94,.97,fract(vL.x/7.)); c*=1.-.45*seam;
  if(vP.y>.5){ c=mix(c,uHaz*(.16+.14*max(0.,N.y)),.8); float q=fract(vL.x/11.); red=step(q,.16+dist*.0003); red=max(red,step(.985-dist*.00012,N.y)*.9); }` : `vec3 a=vH-abs(vL); float ed=abs(vF.x)>.5?min(a.y,a.z):abs(vF.y)>.5?min(a.x,a.z):min(a.x,a.y); a_=ed; b_=a.x;
  if(vP.y>.5){ red=step(ed,min(w,min(vH.x,vH.z)*.4)); if(N.y>.5&&vP.y<1.5){ float hz=step(ed,w+1.7)*step(.5,fract((vL.x+vL.z)/3.2)); red=max(red,hz*.55*min(1.,120./dist)); } }`}
  if(vP.w>1.5){ float up=step(.5,N.y); vec2 q=mix(vec2((vW.x+vW.z)*.42,vW.y*.016+uT*.75),vW.xz*.17+vec2(uT*.09,uT*.05),up); float n=texture2D(uNoise,q).r, n2=texture2D(uNoise,q*vec2(2.7,1.9)+.4).g, st=smoothstep(.46,.8,n*.55+n2*.45); c=mix(vec3(.01,.03,.09),fogC(reflect(V,vec3(0.,1.,0.)))*vec3(.6,.55,1.),.10-.08*up)+vec3(.12,.2,.85)*st*(.26-.2*up)+bounce(.4)*(.5-.42*up); if(up>.5&&vH.y<.5&&max(vH.x,vH.z)<40.) c=hzFace(c*.5,vL.xz,dist); } // running water; a flooded roof is still a roof
  if(vP.y>.5&&N.y>.5) c=hzFace(c,vL.xz,dist);
  float glow=vP.x; if(vP.w>.95&&vP.w<1.5&&vC.r>.5){ float rim=vP.x>.6?step(a_,min(max(.14,dist*.002),min(vH.x,vH.z)*.27)):N.y>.5?step(b_,max(.42,dist*.004)):0.; float qt=max(0.,vP.w-1.)*2.5; c*=(1.-rim*.97)*(1.-.35*qt); glow*=(1.-rim)*(1.-.55*qt); if(vP.x<.6){ c=mix(c,vec3(.5,.56,.7)*dot(c,vec3(.33)),.75*qt); glow*=1.-.8*qt; } /* the solid ring keeps its size, because you can bump into it */ } // gold always has a dark rim, so it never melts into red
  else if(vP.w<.5) { float nr=vP.y<.5?mix(.1,1.,smoothstep(4.,34.,dist)):1.; glow*=nr; if(vP.x>.5) c*=nr; } // light strips dim right in front of your face
  if(vP.w>1.5){ c*=mix(.1,1.,smoothstep(3.,75.,dist)); if(N.y<.5){ vec2 m=vec2(vL.x+vL.z,vL.y)/vec2(3.,5.), q=fract(m); float nr=smoothstep(110.,30.,dist), ln=max(step(.95,q.x),step(.96,q.y)); vec2 id=floor(m); float lit=step(.93,hh(id))*step(.2,q.x)*step(q.x,.75)*step(.25,q.y)*step(q.y,.7); c=mix(c,vec3(.02,.05,.09)+c*.6,.6*nr)*(1.-.75*ln*nr)+vec3(.35,.6,.8)*lit*nr*.5+vec3(.005,.014,.026)*nr*(1.-ln); } } // up close the wall shows through the water
  float f=fogF(dist,1.); if(vP.y>.5||(vP.w>1.5&&N.y>.5&&vH.y<.5&&max(vH.x,vH.z)<40.)) f=max(f*.35,smoothstep(230.,620.,dist)*.62); vec3 o=mix(c,fogC(V),f)+vC*glow*1.6*(1.-f*.75)*(vP.w>.95?mix(1.,.5,smoothstep(80.,200.,dist)):vP.w>.5?1.:far(dist));
  o=mix(o,mix(hzC(dist,V,1.55),fogC(V),smoothstep(230.,620.,dist)*.55),red);
  gl_FragColor=vec4(o,1.);
}`),
  sign: () => mat(`
attribute vec3 iPos,iR,iUp,iC; attribute vec4 iUV,iP; varying vec3 vW,vC; varying vec2 vU,vQ; varying vec4 vP;
void main(){ vQ=position.xy; vU=iUV.xy+(position.xy*.5+.5)*iUV.zw; vW=iPos+iR*position.x+iUp*position.y; vC=iC; vP=iP; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `
varying vec3 vC; varying vec2 vU,vQ; varying vec4 vP;
void main(){ vec3 V=vW-cameraPosition; float d=length(V); V/=d; float t=texture2D(uAtlas,vU).r; if(vP.z>.5&&t<.35) discard;
  float fl=step(.06,hh(vec2(floor(uT*9.),vP.x)))*.25+.75; float sw=smoothstep(.12,0.,abs(vQ.y-1.+2.4*fract(uT*.23+vP.x)))*.7;
  vec3 c=vC*(t*(1.5+sw)*fl+.035)*vP.y*far(d)*mix(.3,1.,smoothstep(3.,20.,d)); float f=fogF(d,.8); gl_FragColor=vec4(mix(c,fogC(V),f*.75),1.); }`, { p: { side: THREE.DoubleSide } }),
  holo: () => mat(`
attribute vec3 iPos,iC; attribute vec4 iUV,iP; varying vec3 vW,vC; varying vec2 vU,vQ; varying vec4 vP; uniform float uT;
void main(){ float a=uT*.7+iP.x*6.; mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a)); vQ=position.xy; vU=iUV.xy+(position.xy*.5+.5)*iUV.zw; vec2 p=(r*position.xy)*iP.y*.62*iP.z; vW=iPos+vec3(p.x,sin(uT*2.+iP.x*9.)*.3,-p.y); vC=iC; vP=iP; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `
varying vec3 vC; varying vec2 vU,vQ; varying vec4 vP;
void main(){ if(vP.z<.01) discard; float d=length(vW-cameraPosition), r=length(vQ); float t=texture2D(uAtlas,vU).r; float s=.65+.35*sin(vQ.y*46.+uT*9.);
  float disc=smoothstep(.98,.9,r); float ring=smoothstep(.04,.0,abs(r-.9-.03*sin(uT*3.)));
  vec3 c=vC*(t*1.1*s*(1.-.95*vP.w)+disc*.08*(1.-vP.w)+ring*(.9-.6*vP.w)); gl_FragColor=vec4(c*(1.-fogF(d,.6))*(1.-smoothstep(62.,105.,d)),0.); }`, { p: ADD }),
  glass: () => mat(`
attribute vec3 iPos,iH; attribute vec4 iP; varying vec3 vW; varying vec2 vQ; varying vec3 vH; varying vec4 vP;
void main(){ vQ=position.xy; vH=iH; vP=iP; vW=iPos+vec3(position.x*iH.x,0.,-position.y*iH.z)*iP.x; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `
varying vec2 vQ; varying vec3 vH; varying vec4 vP;
void main(){ if(vP.x<.01) discard; vec3 V=vW-cameraPosition; float d=length(V); vec2 m=vQ*vH.xz; vec2 g=abs(fract(m/4.)-.5); float bar=step(.482,max(g.x,g.y));
  float gl=smoothstep(.12,.0,abs(fract((m.x+m.y)*.045+uT*.12)-.5)); vec3 c=vec3(.55,.92,1.)*(.35+bar*.9+gl*.9)+fogC(vec3(0.,.1,0.))*.25;
  gl_FragColor=vec4(c,(.045+bar*.6+gl*.13)*(1.-fogF(d,.6))); }`, { p: BLEND }),
  haze: () => mat(`
attribute vec3 iPos,iH; varying vec3 vW; varying vec2 vQ; varying float vR; void main(){ vQ=position.xy; vR=iH.y; vW=iPos+vec3(position.x*iH.x,0.,-position.y*iH.z); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `
varying vec2 vQ; varying float vR; void main(){ if(vR>.5&&length(vQ)>1.) discard; vec3 V=vW-cameraPosition; float d=length(V); gl_FragColor=vec4(fogC(V/d)*(vR>1.5?.4:.55),(vR>1.5?.86:.62)*smoothstep(24.,75.,d)*smoothstep(620.,420.,d)); }`, { p: BLEND }), // thin haze in every gold gap: what lies far below it looks far away, and clears as you get close
  lamp: () => mat(`
attribute vec3 iPos,iC; attribute vec4 iP; varying vec3 vW,vC; varying vec2 vQ; uniform vec3 uCamR,uCamU;
void main(){ vQ=position.xy; vC=iC*iP.y; vW=iPos+(uCamR*position.x+uCamU*position.y)*iP.x; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `
varying vec3 vC; varying vec2 vQ; void main(){ float d=length(vW-cameraPosition); float r=max(0.,1.-length(vQ)); float g=r*r*r*.5+pow(r,14.)*1.3; gl_FragColor=vec4(vC*g*(1.-fogF(d,.8))*smoothstep(2.,14.,d),0.); }`, { p: ADD }),
  puff: () => mat(`
attribute vec3 iPos,iC; attribute vec4 iP; varying vec3 vW,vC; varying vec2 vQ; varying vec4 vP; uniform vec3 uCamR,uCamU; uniform float uT;
void main(){ vQ=position.xy; vC=iC; vP=iP; float k=fract(uT*.16+iP.w); float g=iP.z>0.?.35+k*1.1:1.; vW=iPos+vec3(sin(uT*.13+iP.w*6.)*2.,k*iP.z,0.)+(uCamR*position.x+uCamU*position.y)*iP.x*g; if(iP.z>0.) vP.y*=sin(k*3.14159); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `
varying vec3 vC; varying vec2 vQ; varying vec4 vP; void main(){ float d=length(vW-cameraPosition); float r=length(vQ); float n=texture2D(uNoise,vQ*.22+vP.w*3.+uT*.012).r; float a=smoothstep(1.,.15,r+(n-.5)*1.1)*vP.y*.5*smoothstep(6.,46.,d); vec3 c=mix(vC*(.7+.6*n),fogC(vec3(0.,-.3,0.)),fogF(d,.8)*.7); gl_FragColor=vec4(c,a); }`, { p: BLEND }),
  mover: () => mat(`
attribute float aK; attribute vec3 iPos,iC; attribute vec4 iM,iP; varying vec3 vW,vC,vN; varying float vK,vHz; uniform float uT;
void main(){ float o,s=1.; if(iP.w>.5){ o=mod(iM.x+iM.y*uT,iM.z)-iM.z*.5; s=smoothstep(0.,10.,iM.z*.5-abs(o)); } else o=sin(uT*iM.y+iM.x)*iM.z;
  if(iP.z>.5){ vec3 at=iPos+(iP.x>.5?vec3(1.,0.,0.):vec3(0.,0.,1.))*o-cameraPosition; s*=smoothstep(56.,47.,length(at.xz))*smoothstep(200.,165.,length(at)); } // dangerous cars exist only where you can meet them, and are red all over
  vec3 p=position,n=normal; if(iP.y>0.) { if(iM.y<0.) { p.xz=-p.xz; n.xz=-n.xz; } } if(iP.x>.5){ } else { p=vec3(-p.z,p.y,p.x); n=vec3(-n.z,n.y,n.x); }
  vec3 dir=iP.x>.5?vec3(1.,0.,0.):vec3(0.,0.,1.); vW=iPos+dir*o+p*s; vN=n; vC=iC; vK=aK; vHz=iP.z; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `
varying vec3 vC,vN; varying float vK,vHz;
void main(){ vec3 V=vW-cameraPosition; float d=length(V); V/=d; vec3 c=vC*(uAmb*(.7+.3*vN.y)+uSunC*max(dot(vN,uSun),0.)+bounce(.3)); float red=0.; vec3 e=vec3(0.); c=mix(c,uHaz*.42,.93*step(.5,vHz));
  if(vK>.5&&vK<1.5) c=fogC(reflect(V,vN))*.5+.02; else if(vK<2.5&&vK>1.5) e=vec3(1.6,1.75,1.9); else if(vK>2.5&&vK<3.5){ float near=step(.5,vHz); red=near; e=vec3(.05,.08,.12)*(1.-near); } else if(vK>3.5) e=vec3(.25,.6,.75);
  float f=fogF(d,1.); vec3 o=mix(c,fogC(V),f)+e*(1.-f*.8); o=mix(o,hzC(d,V,1.7),red); gl_FragColor=vec4(o,1.); }`),
  blade: () => mat(`
attribute vec3 iPos; attribute vec4 iP,iF; varying vec3 vW,vL,vN; varying float vR,vZ; uniform float uT;
void main(){ float a=iP.x+iP.y*uT, c=cos(a),s=sin(a); vec3 p=vec3((position.x*.5+.5)*iP.z,position.y*.35+position.z*.28,position.z*1.3*iP.w*(1.+.35*(position.x*.5+.5))); vZ=position.z; vR=position.x*.5+.5; vL=p; vN=vec3(c*normal.x-s*normal.z,normal.y,s*normal.x+c*normal.z); vW=iPos+vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `
varying vec3 vL,vN; varying float vR,vZ; void main(){ vec3 V=vW-cameraPosition; float d=length(V); V/=d; vec3 c=uHaz*.1+vec3(.1,.06,.05)*(uAmb*2.+uSunC*max(dot(vN,uSun),0.)+bounce(.2)); float red=step(abs(vZ),.6); c=vec3(.004,.006,.012); // solid blade, black rim: it reads against red things behind it
  float f=fogF(d,1.); vec3 o=mix(c,fogC(V),f); o=mix(o,hzC(d,V,2.),red); gl_FragColor=vec4(o,1.); }`),
  ring: () => mat(`
attribute vec3 iPos; attribute vec4 iP; varying vec3 vW,vN; varying float vA,vD; uniform float uT; uniform vec3 uAim;
void main(){ float a=uT*.6+iP.x; mat2 r=mat2(cos(a),-sin(a),sin(a),cos(a)); vec3 p=position; float g=iP.y+(1.-iP.y)*2.2; p.xz=r*p.xz*g; vN=vec3(normal.x*cos(a)+normal.z*sin(a),normal.y,-normal.x*sin(a)+normal.z*cos(a)); if(iP.w<.5) p+=normal*length(cameraPosition-iPos)*.0016; vA=iP.y; vD=iP.w; if(vD<.5&&length(iPos-uAim)>1.) vA*=iP.y>.99?0.:.05; if(vD>.5){ vec3 ab=uAim-cameraPosition, ap=iPos-cameraPosition; float t=clamp(dot(ap,ab)/dot(ab,ab),0.,1.); vA*=smoothstep(6.,3.5,length(ap-ab*t)); } if(vD>.5) p*=clamp(length(cameraPosition-iPos)*.022,1.,3.2); vW=iPos+p*iP.z; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `
varying vec3 vN; varying float vA,vD; void main(){ float d=length(vW-cameraPosition); if(vA<.01) discard; float nr=vD>.5?smoothstep(12.,34.,d):smoothstep(2.,14.,d); float vis=vA*nr*(vD>.5?1.-smoothstep(110.,170.,d):.9-.8*smoothstep(20.,60.,d)); float fc=smoothstep(.15,.6,abs(dot(normalize(vN),normalize(vW-cameraPosition)))); if(vD>.5) fc=1.; vec3 c=mix(vec3(0.,.12,.1),vec3(.03,1.2,.5)*(1.1+.5*smoothstep(260.,60.,d)),fc); gl_FragColor=vec4(c*vis,vis*(vD>.5?.5:.92)); }`, { p: { ...ADD, blendDst: THREE.OneMinusSrcAlphaFactor } }),
  guide: () => mat(`
varying vec3 vW; varying vec2 vQ; uniform vec3 uAt; uniform vec4 uG; uniform vec3 uCamR,uCamU; // one clear target: the next ring, never smaller than a fingertip on screen
void main(){ vQ=position.xy; vW=uAt; vec4 c=projectionMatrix*viewMatrix*vec4(uAt,1.); float r=max(uG.x*projectionMatrix[1][1]/max(c.w,.1),uG.y)*uG.z; c.xy+=position.xy*1.45*r*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*c.w; gl_Position=c; }`, `
varying vec2 vQ; uniform vec4 uG; uniform float uTh,uF; void main(){ float r=length(vQ)*1.45, a=abs(r-1.); float t=uTh; float core=smoothstep(t,t*.7,a), dark=smoothstep(t*3.2,t*1.4,r<1.?a*(1.+uF*.9):a)*(1.-core); float fill=smoothstep(1.,.94,r)*mix(.66,0.,uF); 
  vec3 c=vec3(.03,1.12,.46)*core+vec3(0.,.012,.03)*dark+vec3(0.,.02,.03)*fill; gl_FragColor=vec4(c,min(1.,core+dark*.85+fill*(1.-core)))*uG.w; }`, { uniforms: { uAt: { value: new THREE.Vector3() }, uG: { value: new THREE.Vector4(4.2, 0.075, 1, 1) }, uTh: { value: 0.13 }, uF: { value: 0 } }, p: { ...ADD, depthTest: false, blendDst: THREE.OneMinusSrcAlphaFactor } }),
  streak: () => mat(`
attribute vec3 iPos; attribute float iS; varying vec3 vW; varying float vA; varying vec2 vQ; uniform vec3 uVel,uCenter; uniform float uLen; uniform vec3 uBox;
void main(){ vec3 q=mod(iPos*uBox-uCenter,uBox)-uBox*.5; vec3 c=uCenter+q; vec3 dir=normalize(uVel); vec3 t=normalize(cross(dir,c-cameraPosition+vec3(.001))); vQ=position.xy; vW=c+dir*position.y*uLen*(.6+iS)+t*position.x*(.012+.02*iS); float rad=length(q-dir*dot(q,dir)); vA=smoothstep(1.2,5.,rad)*smoothstep(.5,.35,abs(q.y)/uBox.y); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `
varying float vA; varying vec2 vQ; uniform float uAlpha; uniform vec3 uTint; void main(){ float a=clamp(vA,0.,1.)*max(0.,1.-abs(vQ.x))*max(0.,1.-vQ.y*vQ.y)*uAlpha; gl_FragColor=vec4(uTint*a,0.); }`, { uniforms: { uVel: { value: new THREE.Vector3(0, -1, 0) }, uCenter: { value: new THREE.Vector3() }, uLen: { value: 1 }, uBox: { value: new THREE.Vector3(44, 90, 44) }, uAlpha: { value: 0 }, uTint: { value: col(0xffffff) } }, p: ADD }),
  shard: () => mat(`
attribute vec3 iPos,iV,iC; attribute vec4 iP; varying vec3 vW,vC; varying float vA; uniform float uT;
void main(){ float t=uT-iP.x; float l=clamp(t/iP.y,0.,1.); vA=t<0.||t>iP.y?0.:1.-l; vA*=smoothstep(5.,14.,length(iPos+iV*t-cameraPosition)); float a=t*iP.z; vec3 p=position*iP.w*step(.001,vA); p.xy=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xy; p.yz=mat2(cos(a*.7),-sin(a*.7),sin(a*.7),cos(a*.7))*p.yz; vW=iPos+iV*t+vec3(0.,-6.*t*t,0.)+p; vC=iC; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, `
varying vec3 vC; varying float vA; void main(){ if(vA<=0.) discard; gl_FragColor=vec4(vC*vA*.55,0.); }`, { p: ADD }),
  wing: () => mat(`
attribute vec2 aW; varying vec3 vW; varying vec2 vQ; uniform float uOpen,uSway,uFlare,uT;
void main(){ vQ=aW; vec3 p=position; float s=sign(p.x), o=uOpen; float fl=sin(uT*38.+aW.x*9.+s)*.5+sin(uT*61.+aW.x*15.)*.5; p.x=s*mix(.9+abs(p.x)*.35,abs(p.x),o); p.y=mix(p.y-1.3,p.y,o)+uSway*s*.16+fl*(.006+.03*uFlare)*aW.x*aW.y+uFlare*.16*aW.x; p.z+=uFlare*.22*aW.x; vW=p; gl_Position=projectionMatrix*vec4(p,1.); }`, `
varying vec2 vQ; uniform float uOpen,uFlare; void main(){ float q=fract(vQ.x*7.), rib=smoothstep(.07,.03,min(q,1.-q)), fine=smoothstep(.12,.0,abs(fract(vQ.y*9.+vQ.x*4.)-.5))*.25; float lead=smoothstep(.9,.95,vQ.y), trail=smoothstep(.05,.02,vQ.y);
  vec3 c=mix(vec3(.16,.26,.5),vec3(.5,.72,1.),vQ.y)*(.5+fine)+vec3(.9,.97,1.)*(rib*.3+lead*.55+trail*.2)+vec3(.8,.95,1.)*uFlare*.18; gl_FragColor=vec4(c,(.3+.2*vQ.y+rib*.3+lead*.45+trail*.2)*uOpen*smoothstep(0.,.04,vQ.x)); }`, { uniforms: { uOpen: { value: 0 }, uSway: { value: 0 }, uFlare: { value: 0 } }, p: { ...BLEND, depthTest: false } }),
  sky: kind => mat(`
varying vec3 vW; varying vec3 vD; uniform vec3 uCamR,uCamU,uCamF; uniform vec2 uTan;
void main(){ vD=uCamF+uCamR*position.x*uTan.x+uCamU*position.y*uTan.y; vW=cameraPosition; gl_Position=vec4(position.xy,1.,1.); }`, `
varying vec3 vD; uniform float uDeck; uniform vec3 uC1,uC2,uC3;
float cloud(vec2 q){ vec2 w=(texture2D(uNoise,q*.45).rg-.5)*.35; return texture2D(uNoise,q*.8+w,2.6).a*.62+texture2D(uNoise,mat2(.8,.6,-.6,.8)*q*1.5+w*2.+uT*.002,2.4).a*.3+texture2D(uNoise,q*3.-w,2.).r*.08; }
void main(){ vec3 d=normalize(vD); vec3 c=fogC(d);
  ${kind === 0 ? `
  float s=max(dot(d,uSun),0.); c+=uSunC*(pow(s,6.)*.16+pow(s,300.)*3.);
  if(d.y<-.02){ float h=(cameraPosition.y-uDeck)/-d.y; vec2 p=cameraPosition.xz+d.xz*h; vec2 q=p*.00042+uT*.0012; vec2 off=uSun.xz*.012; float n=cloud(q), m=cloud(q+off); float lit=smoothstep(-.1,1.1,(n-m)*1.5+.55);
    vec3 cl=mix(uC1,uC2,lit)*(.72+.5*n); cl=mix(uC3,cl,smoothstep(.34,.62,n)); c=mix(cl,c,clamp(1.-exp(-h*.00011),0.,.9)); }` : kind === 1 ? `
  if(d.y<-.02){ float h=(cameraPosition.y-uDeck)/-d.y; vec2 p=cameraPosition.xz+d.xz*h; vec2 g=abs(fract(p/70.)-.5); float ln=smoothstep(.455,.5,max(g.x,g.y)); vec2 id=floor(p/70.); float mv=step(.72,fract((g.x>g.y?p.y:p.x)*.035+uT*(hh(id)>.5?.5:-.5))); float blk=texture2D(uNoise,p*.004).r;
    vec3 cl=mix(uC1,uC2,blk)*(.25+blk*.5)+uC3*ln*(.35+1.6*mv)+uC2*step(.8,hh(floor(p/7.)))*.35; c=mix(cl,c,1.-exp(-h*.00085)); }` : `
  if(d.y<-.02){ float h=(cameraPosition.y-uDeck)/-d.y; vec2 p=cameraPosition.xz+d.xz*h; float n=texture2D(uNoise,p*.021+vec2(uT*.03,0.)).r-texture2D(uNoise,p*.017-vec2(0.,uT*.026)).g; vec3 N=normalize(vec3(n*.9,1.,n*.7)); vec3 R=reflect(d,N); float gl=pow(max(0.,1.-abs(fract(p.x*.021+n*.6)-.5)*2.),5.)+pow(max(0.,1.-abs(fract(p.y*.017+n*.5+.3)-.5)*2.),5.);
    vec3 cl=uC1*(.5+R.y*.5)+mix(uC2,uC3,smoothstep(-.2,.2,n))*gl*.6+vec3(.6,.9,1.)*smoothstep(.17,.24,n)*.35; c=mix(cl,c,1.-exp(-h*.0013)); }`}
  gl_FragColor=vec4(c,1.); }`, { uniforms: { uTan: { value: new THREE.Vector2(1, 1) }, uDeck: { value: -5000 }, uC1: { value: col(0) }, uC2: { value: col(0) }, uC3: { value: col(0) } }, p: { depthWrite: false, depthFunc: THREE.LessEqualDepth } }),
};
