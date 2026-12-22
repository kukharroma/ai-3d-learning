import { Environment, Lightformer } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, type Points, type ShaderMaterial } from 'three';
import { createRng } from '../engine/rng';
import { anim } from './clock';

const VERT = `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position = p.xyww; }`;
const FRAG = `varying vec3 vD; uniform float time;
float h(vec3 p){ return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5453); }
float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){ float a = n(vD*2.2+time*.01)*.6+n(vD*5.+3.)*.4; float b = n(vD*1.6+9.);
 vec3 c = vec3(.012,.015,.032); c += vec3(.05,.03,.13)*smoothstep(.45,.95,a)*.55; c += vec3(.0,.06,.10)*smoothstep(.5,1.,b)*.45;
 c += (h(vec3(gl_FragCoord.xy,1.))-.5)*.006; gl_FragColor = vec4(c,1.); }`;

/** Фон, зоряний пил і світло. Без завантаження HDR-карт з мережі. */
export function Backdrop() {
  const dust = useRef<Points>(null);
  const sky = useRef<ShaderMaterial>(null);
  const geo = useMemo(() => {
    const rng = createRng(5), n = 900, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 60 + rng() * 220, a = rng() * Math.PI * 2, z = rng() * 2 - 1, s = Math.sqrt(1 - z * z);
      p.set([r * s * Math.cos(a), r * z, r * s * Math.sin(a)], i * 3);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    return g;
  }, []);
  useFrame(({ camera }) => {
    if (dust.current) { dust.current.position.copy(camera.position).multiplyScalar(0.9); dust.current.rotation.y += anim.dt * 0.004; }
    if (sky.current) sky.current.uniforms.time.value = anim.t;
  });
  return (
    <>
      <mesh frustumCulled={false} renderOrder={-10} raycast={() => null}>
        <sphereGeometry args={[10, 32, 32]} />
        <shaderMaterial ref={sky} vertexShader={VERT} fragmentShader={FRAG} side={BackSide} depthWrite={false} depthTest={false} uniforms={{ time: { value: 0 } }} />
      </mesh>
      <points ref={dust} geometry={geo} raycast={() => null}>
        <pointsMaterial size={1.6} sizeAttenuation={false} color="#8fa0ff" transparent opacity={0.4} depthWrite={false} blending={AdditiveBlending} />
      </points>
      <ambientLight intensity={0.5} />
      <directionalLight position={[12, 20, 24]} intensity={1.4} color="#dfe6ff" />
      <pointLight position={[-24, 8, 14]} intensity={500} color="#7a5cff" />
      <pointLight position={[30, -10, 18]} intensity={420} color="#2ec8ff" />
      <Environment resolution={64} frames={1}>
        <Lightformer intensity={2} position={[0, 6, 6]} scale={[12, 2, 1]} color="#9fb4ff" />
        <Lightformer intensity={1.4} position={[-7, 0, 3]} scale={[2, 9, 1]} color="#a486ff" />
        <Lightformer intensity={1.4} position={[7, 0, 3]} scale={[2, 9, 1]} color="#5cd6ff" />
      </Environment>
    </>
  );
}
