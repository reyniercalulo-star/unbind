import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createRandom } from "@/engine/core/math";
import { SUN_DIRECTION } from "./bake";

const HAZE = "#c9d6dc";

/** Sky, river and the far bank. Nothing here can be reached or shot. */
export function createSurroundings() {
  const group = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: SUN_DIRECTION }, haze: { value: new THREE.Color(HAZE) } },
    vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform vec3 haze;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
        vec3 c=mix(haze, vec3(.20,.42,.68), pow(y,.55));
        vec2 p=v.xz/(y+.18); float k=smoothstep(.48,.78,fbm(p*1.3)); float lit=fbm(p*1.3+sun.xz*.25);
        c=mix(c, mix(vec3(.98,.96,.92), vec3(.66,.73,.80), lit), k*smoothstep(.02,.22,y)*.85);
        float s=max(dot(v,sun),0.); c+=vec3(1.,.82,.55)*(pow(s,700.)*6.+pow(s,8.)*.16);
        gl_FragColor=vec4(c,1.); 
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1;
  group.add(sky);

  const time = { value: 0 };
  const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { t: time, sun: { value: SUN_DIRECTION }, haze: { value: new THREE.Color(HAZE) } },
    vertexShader: "varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }",
    fragmentShader: `varying vec3 w; uniform float t; uniform vec3 sun; uniform vec3 haze;
      vec2 wave(vec2 p, vec2 d, float f, float s){ return d*cos(dot(p,d)*f+t*s); }
      void main(){ vec3 e=cameraPosition-w; float far=length(e); e/=far;
        vec2 g=wave(w.xz,vec2(.8,.6),1.1,1.1)*.05+wave(w.xz,vec2(-.5,.86),2.3,1.7)*.045+wave(w.xz,vec2(.96,-.28),4.7,2.3)*.035+wave(w.xz,vec2(.2,.98),8.1,3.1)*.02;
        vec3 n=normalize(vec3(-g.x,1.,-g.y)/vec3(1.+far*.02,1.,1.+far*.02));
        float fr=.04+.96*pow(1.-max(dot(n,e),0.),5.);
        vec3 c=mix(vec3(.035,.13,.14), mix(haze,vec3(.42,.58,.72),.45), fr);
        c+=vec3(1.,.85,.6)*pow(max(dot(reflect(-e,n),sun),0.),220.)*1.6;
        c=mix(c,haze,1.-exp(-far*.0045)); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  water.position.y = -1.9;
  group.add(water);

  // Far bank: warehouses, chimneys and cranes, kept pale by haze
  const random = createRandom(21), parts: THREE.BufferGeometry[] = [];
  const box = (x: number, y: number, z: number, w: number, h: number, d: number) => parts.push(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z));
  for (let i = 0; i < 70; i++) {
    const a = -2.3 + (i / 70) * 4.2, r = 120 + random() * 45, x = Math.cos(a) * r + 20, z = Math.sin(a) * r, h = 5 + random() * 15;
    box(x, -2, z, 9 + random() * 16, h, 9 + random() * 12);
    if (i % 9 === 4) box(x, -2, z, 2, h + 20, 2);
    if (i % 11 === 6) { box(x, -2, z, 1, 38, 1); box(x + 6, 34, z, 30, 1, 1); }
  }
  // City side, behind the walls
  for (let i = 0; i < 40; i++) { const a = 1.9 + (i / 40) * 2.2; box(Math.cos(a) * (62 + random() * 20), -2, Math.sin(a) * (66 + random() * 20), 10 + random() * 8, 9 + random() * 14, 10); }
  group.add(new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshBasicMaterial({ color: "#8fa2ad" })));

  // Moored barge beyond the quay
  const barge = new THREE.Group();
  const hull = new THREE.MeshLambertMaterial({ color: "#7c3329" }), cabin = new THREE.MeshLambertMaterial({ color: "#dcdcd2" }), deck = new THREE.MeshLambertMaterial({ color: "#5d6468" });
  const put = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); barge.add(o); };
  put(hull, 5.6, 2.2, 24, 0, 0, 0); put(deck, 5.2, 0.2, 23.4, 0, 1.15, 0); put(cabin, 3.6, 2.6, 4, 0, 2.5, 9); put(deck, 4, 0.2, 4.6, 0, 3.9, 9);
  put(hull, 0.4, 2.6, 0.4, 1, 5.1, 9.6); put(deck, 4, 1.1, 13, 0, 1.7, -3);
  barge.position.set(27.5, -1.6, -2);
  for (const m of [hull, cabin, deck]) { m.emissive.copy(m.color); m.emissiveIntensity = 0.45; }
  group.add(barge);

  return { group, update: (seconds: number) => { time.value = seconds; barge.position.y = -1.6 + Math.sin(seconds * 0.7) * 0.05; barge.rotation.z = Math.sin(seconds * 0.5) * 0.006; } };
}
