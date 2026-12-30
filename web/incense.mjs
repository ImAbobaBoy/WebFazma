import * as T from './vendor/three.js';

// One translucent draw per active bundle. The smoke and the ember halo
// share a camera-facing plane whose origin follows the receding tips.
let turbulence;
function smokeNoise(){
 if(turbulence)return turbulence;
 const size=128,data=new Uint8Array(size*size);
 let seed=181;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const smooth=t=>t*t*(3-2*t);
 for(let n=4;n<=64;n*=2){
  const grid=Float32Array.from({length:n*n},rnd);
  const at=(x,y)=>grid[(x%n)+(y%n)*n];
  for(let i=0;i<data.length;i++){
   const x=(i%size)*n/size,y=Math.floor(i/size)*n/size;
   const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);
   const p=(1-u)*at(a,b)+u*at(a+1,b),q=(1-u)*at(a,b+1)+u*at(a+1,b+1);
   data[i]+=((1-v)*p+v*q)*124*Math.pow(4/n,.88);
  }
 }
 const map=turbulence=new T.DataTexture(data,size,size,T.RedFormat);
 map.magFilter=map.minFilter=T.LinearFilter;
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.needsUpdate=true;
 return map;
}
function plume(bundle,held){
 const {illumination,night,level}=bundle.material.uniforms;
 const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  uniforms:{noiseMap:{value:smokeNoise()},level,illumination,night,held:{value:+held}},
  transparent:true,depthWrite:false,
  vertexShader:`
   varying vec2 xy;
   uniform float held;
   void main(){
    xy=vec2(uv.x-.5,uv.y*1.7-.23);
    vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
    float scale=length(modelMatrix[1].xyz)*mix(.177,.116,held);
    vec3 up=mix(viewMatrix[1].xyz,vec3(0.,1.,0.),held);
    center.xyz+=(vec3(xy.x,0.,0.)+xy.y*up)*scale;
    gl_Position=projectionMatrix*center;
   }`,
  fragmentShader:`
   varying vec2 xy;
   uniform sampler2D noiseMap;
   uniform float level,illumination,night;
   float field(vec2 p){return texture2D(noiseMap,p).r-.47;}
   void main(){
    float t=level*5.;
    float h=max(0.,xy.y);
    vec2 p=vec2(xy.x*1.7,h*.89-t*.37);
    float curl=field(p*.67+vec2(.11*t,.4));
    float wave=field(p+vec2(.25+curl*.37,0.));
    float drift=h*(.12*sin(5.2*h-t*2.7)+.44*curl);
    float x=xy.x-drift-(.055+.16*h)*wave;
    float density=field(vec2(x*3.1,p.y*1.5)+vec2(.17*curl,.18*wave));
    float width=.021+.109*h;
    float body=x/width;
    float wisp=(x-.042*sin(h*12.-t*3.7)-density*.091)/(.012+.063*h);
    float fog=(.32*exp(-body*body)+.23*exp(-wisp*wisp)+.071*exp(-body*body*.23));
    fog*=clamp(.65+density*1.85+wave*.79,.04,1.4);
    fog*=smoothstep(-.02,.049,xy.y)*(1.-smoothstep(.15,1.42,h));
    fog*=smoothstep(h,h+.33,t*1.65)*(1.-smoothstep(4.32,5.,t));
    float glow=exp(-dot(xy,xy)*142.)*(.225+.045*sin(t*24.))*(1.-smoothstep(4.3,4.92,t));
    vec3 smoke=vec3(.59,.59,.56)*(.16+.63*illumination);
    vec3 c=mix(smoke,vec3(1.,.165,.019),glow/max(.0001,fog+glow));
    c=mix(c,dot(c,vec3(.262,.644,.094))*vec3(.64,1.25,.84),night);
    gl_FragColor=vec4(c,(fog+glow)*smoothstep(0.,.09,t));
    #include <colorspace_fragment>
   }`
 }));
 mesh.name='Incense smoke';
 mesh.userData.meter=true;
 bundle.add(mesh);return mesh;
}

export function smoulder(bundle,progress,held){
 const u=bundle.material.uniforms;
 u.level.value=progress;
 let m=bundle.userData.plume;
 if(progress<=0){if(m)m.visible=false;return}
 if(!m)m=bundle.userData.plume=plume(bundle,held);
 m.visible=true;
 m.position.y=.071-.016*progress;
}
