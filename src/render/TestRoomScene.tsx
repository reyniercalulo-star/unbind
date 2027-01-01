"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Simulation } from "@/engine/simulation";

const HORIZONTAL_FOV = (103 * Math.PI) / 180;
const MARKS = 40;

/** One-metre grid in world space, so speed and distance are easy to judge. */
function createGridMaterial() {
  const m = new THREE.MeshLambertMaterial({ color: "#8b929c" });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorld; varying vec3 vFace;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\nvWorld = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWorld; varying vec3 vFace;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 f = abs(vFace);
        vec2 p = f.y > 0.5 ? vWorld.xz : f.x > 0.5 ? vWorld.zy : vWorld.xy;
        vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p);
        diffuseColor.rgb *= f.y > 0.5 ? 0.55 : 1.0;
        diffuseColor.rgb *= mix(0.78, 1.0, clamp(min(g.x, g.y), 0.0, 1.0));
        float head = smoothstep(0.02, 0.012, abs(vWorld.y - 1.62));
        if (f.y < 0.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.05, 0.05), head);`);
  };
  return m;
}

function World({ sim, running }: { sim: Simulation; running: React.RefObject<boolean> }) {
  const { camera, size } = useThree();
  const marks = useRef<THREE.InstancedMesh>(null);
  const drawn = useRef(0);
  const material = useMemo(createGridMaterial, []);
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = (2 * Math.atan(Math.tan(HORIZONTAL_FOV / 2) / (size.width / size.height)) * 180) / Math.PI;
    cam.rotation.order = "YXZ";
    cam.updateProjectionMatrix();
  }, [camera, size]);

  useEffect(() => {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MARKS; i++) marks.current!.setMatrixAt(i, zero);
    marks.current!.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame((_, delta) => {
    if (running.current) sim.advance(delta);
    const eye = sim.eyePosition();
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(sim.pitch, sim.yaw, 0);
    const shot = sim.lastShot;
    if (shot && shot.id !== drawn.current) {
      drawn.current = shot.id;
      if (shot.impact) {
        const { x, y, z } = shot.impact;
        marks.current!.setMatrixAt(shot.id % MARKS, new THREE.Matrix4().makeTranslation(x, y, z));
        marks.current!.instanceMatrix.needsUpdate = true;
      }
    }
  });

  return (
    <>
      <hemisphereLight args={["#ffffff", "#5b626c", 2.2]} />
      <directionalLight position={[8, 14, 5]} intensity={1.4} />
      {sim.map.boxes.map((b, i) => (
        <mesh key={i} material={material}
          position={[(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2]}>
          <boxGeometry args={[b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z]} />
        </mesh>
      ))}
      <instancedMesh ref={marks} args={[undefined, undefined, MARKS]} frustumCulled={false}>
        <sphereGeometry args={[0.035, 8, 6]} />
        <meshBasicMaterial color="#111316" />
      </instancedMesh>
    </>
  );
}

export function TestRoomScene(props: { sim: Simulation; running: React.RefObject<boolean>; renderScale: number }) {
  return (
    <Canvas flat dpr={props.renderScale} camera={{ near: 0.05, far: 100 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}>
      <color attach="background" args={["#b9c0c9"]} />
      <World sim={props.sim} running={props.running} />
    </Canvas>
  );
}
