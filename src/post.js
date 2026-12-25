// Glow, color and lens effects. Three quality steps; the lowest skips the glow.
import * as THREE from 'three';
const VS = 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(R) {
    this.R = R; this.cam = new THREE.Camera(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.q = new THREE.Mesh(g); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q);
    const m = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 vU; ' + fs, uniforms: u, depthTest: false, depthWrite: false });
    this.bright = m('uniform sampler2D t; uniform vec2 px; uniform float th; void main(){ vec3 c=(texture2D(t,vU+px*vec2(-1,-1)).rgb+texture2D(t,vU+px*vec2(1,-1)).rgb+texture2D(t,vU+px*vec2(-1,1)).rgb+texture2D(t,vU+px).rgb)*.25; c=min(c,vec3(6.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(th,th+.7,l),1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0.9 } });
    this.blur = m('uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,vU).rgb*.227; c+=(texture2D(t,vU+d*1.385).rgb+texture2D(t,vU-d*1.385).rgb)*.316; c+=(texture2D(t,vU+d*3.231).rgb+texture2D(t,vU-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.final = m(`uniform sampler2D t,b1,b2; uniform float bloom,ex,speed,stream,ca,rew,sat,T,asp; uniform vec4 flash; uniform vec3 lift,gain,ring,side;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 u=vU, c=u-.5; float r2=dot(c,c)*2.;
  if(rew>0.){ u.x+=(step(.5,fract(u.y*24.+T*31.))-.5)*.02*rew; u=.5+(u-.5)*(1.-.05*rew); }
  float rk=ring.z>0.?1.-smoothstep(ring.z,ring.z*1.35,length((u-ring.xy)*vec2(asp,1.))):0.; // the target ring stays sharp at any speed
  vec2 o=c*r2*ca*(1.-rk); vec3 x;
  if(speed>.02){ x=vec3(0.); for(int i=0;i<6;i++){ float k=float(i)/5.; x+=texture2D(t,u-c*r2*speed*(1.-rk)*.075*k).rgb; } x/=6.; } else x=texture2D(t,u).rgb;
  x.r=mix(x.r,texture2D(t,u+o).r,.5); x.b=mix(x.b,texture2D(t,u-o).b,.5);
  if(bloom>0.) x+=(texture2D(b1,u).rgb*.55+texture2D(b2,u).rgb*.75)*bloom*(1.-.65*rk);
  x=x*ex*gain+lift*.02; x+=vec3(.3,.5,.95)*stream*pow(r2,2.2)*.16;
  { float sl=length(side.xy); if(side.z>.01&&sl>.05){ float e=dot(c,side.xy/sl)*2.; x+=vec3(.12,1.,.72)*side.z*.75*smoothstep(.72,1.1,e)*(.75+.25*sin(vU.y*70.+vU.x*40.-T*60.)); } } // wind along the wall you are skimming
  x*=1.-.42*smoothstep(.35,1.25,r2); x=aces(x); float l=dot(x,vec3(.3,.59,.11)); x=mix(vec3(l),x,sat*(1.-rew*.85)); x=mix(x,flash.rgb,flash.a);
  x=pow(x,vec3(1./2.2)); x+=(fract(sin(dot(gl_FragCoord.xy+fract(T)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.014; gl_FragColor=vec4(x,1.); }`,
      { t: { value: null }, b1: { value: null }, b2: { value: null }, bloom: { value: 1 }, ex: { value: 1 }, speed: { value: 0 }, stream: { value: 0 }, ca: { value: 0.01 }, rew: { value: 0 }, sat: { value: 1.1 }, T: { value: 0 }, asp: { value: 1 }, ring: { value: new THREE.Vector3() }, side: { value: new THREE.Vector3() }, flash: { value: new THREE.Vector4() }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) } });
    this.rt = [];
  }
  size(w, h, samples, glow) {
    this.rt.forEach(r => r.dispose()); this.glow = glow; const o = { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }, mk = (k, e) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k)), { ...o, ...e });
    this.main = mk(1, { depthBuffer: true, samples }); this.rt = [this.main]; if (glow) { this.a = mk(4); this.b = mk(4); this.c = mk(12); this.d = mk(12); this.rt.push(this.a, this.b, this.c, this.d); }
  }
  pass(m, to) { this.q.material = m; this.R.setRenderTarget(to); this.R.render(this.sc, this.cam); }
  render(scene, cam) {
    const R = this.R, F = this.final.uniforms; R.setRenderTarget(this.main); R.clear(); R.render(scene, cam);
    if (this.glow) {
      const B = this.blur.uniforms, bl = (from, to, x, y) => { B.t.value = from.texture; B.d.value.set(x / from.width, y / from.height); this.pass(this.blur, to); };
      this.bright.uniforms.t.value = this.main.texture; this.bright.uniforms.px.value.set(1 / this.main.width, 1 / this.main.height); this.pass(this.bright, this.a);
      bl(this.a, this.b, 1, 0); bl(this.b, this.a, 0, 1); bl(this.a, this.c, 1, 0); bl(this.c, this.d, 0, 1); bl(this.d, this.c, 1.6, 0); bl(this.c, this.d, 0, 1.6);
      F.b1.value = this.a.texture; F.b2.value = this.d.texture;
    }
    const bk = F.bloom.value; if (!this.glow) F.bloom.value = 0; F.t.value = this.main.texture; this.pass(this.final, null); F.bloom.value = bk;
  }
}
