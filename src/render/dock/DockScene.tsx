"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { chestOf } from "@/engine/enemies/enemy";
import type { SiteRun } from "@/engine/siteRun";
import { lightAt, SUN_DIRECTION, useBakedLight } from "./bake";
import { dockBoxes, type DockWorld } from "./build";
import { createSentry, createWeaponView } from "./sentry";
import { createSurroundings } from "./surroundings";

const HORIZONTAL_FOV = (103 * Math.PI) / 180;
const MAX_ENEMIES = 5, MARKS = 60, TRACERS = 12;
const UP = new THREE.Vector3(0, 1, 0);

/** Everything that moves: sentries, weapon, tracers, flashes and bullet marks. */
function createActors(run: SiteRun, world: DockWorld) {
  const group = new THREE.Group();
  const bodies = [createSentry(false), createSentry(true)];
  const sentries = Array.from({ length: MAX_ENEMIES }, () => {
    const light = { value: new THREE.Color() };
    const mesh = new THREE.Mesh(bodies[0], useBakedLight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), light));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.rotation.order = "YXZ";
    mesh.visible = false;
    group.add(mesh);
    return { mesh, light };
  });

  const views = { rook: createWeaponView("rook"), wisp: createWeaponView("wisp"), anvil: createWeaponView("anvil") };
  const weaponLight = { value: new THREE.Color(0.6, 0.6, 0.6) };
  const weapon = new THREE.Mesh(views.rook, useBakedLight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.1 }), weaponLight));
  weapon.receiveShadow = true;
  weapon.frustumCulled = false;
  group.add(weapon);

  const flashTexture = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d")!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "#fff"); r.addColorStop(0.25, "#ffd98a"); r.addColorStop(1, "rgba(255,120,20,0)");
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const flash = () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTexture, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    s.visible = false; group.add(s);
    return { sprite: s, until: 0 };
  };
  const ownFlash = flash(), enemyFlashes = sentries.map(flash);

  const tracerShape = new THREE.BoxGeometry(0.016, 1, 0.016);
  const tracers = Array.from({ length: TRACERS }, () => {
    const mesh = new THREE.Mesh(tracerShape, new THREE.MeshBasicMaterial({ color: "#ffdf9c", transparent: true, depthWrite: false, toneMapped: false }));
    mesh.visible = false; group.add(mesh);
    return { mesh, until: 0 };
  });
  const marks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 7, 5), new THREE.MeshBasicMaterial({ color: "#16181a" }), MARKS);
  marks.frustumCulled = false;
  group.add(marks);

  let now = 0, nextMark = 0, nextTracer = 0, recoil = 0, sway = 0, shadowsDirty = true;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Matrix4(), muzzle = new THREE.Vector3(), rgb: [number, number, number] = [0, 0, 0];
  const tracer = (from: THREE.Vector3, to: THREE.Vector3, color: string) => {
    const t = tracers[nextTracer++ % TRACERS]!, length = from.distanceTo(to);
    if (length < 0.5) return;
    t.mesh.position.lerpVectors(from, to, 0.5);
    t.mesh.scale.set(1, length, 1);
    t.mesh.quaternion.setFromUnitVectors(UP, b.copy(to).sub(from).normalize());
    (t.mesh.material as THREE.MeshBasicMaterial).color.set(color);
    t.mesh.visible = true; t.until = now + 0.05;
  };

  const start = () => {
    weapon.geometry = views[run.weapon.id];
    sentries.forEach(({ mesh, light }, i) => {
      const e = run.enemies[i];
      mesh.visible = !!e;
      if (!e) return;
      mesh.geometry = bodies[e.crouched ? 1 : 0]!;
      mesh.position.set(e.feet.x, e.feet.y, e.feet.z);
      // Average light from above and the front, lifted a little so sentries stay readable.
      lightAt(chestOf(e), { x: 0, y: 1, z: 0 }, dockBoxes, world.lamps, rgb);
      light.value.setRGB(rgb[0] * 0.75 + 0.14, rgb[1] * 0.75 + 0.14, rgb[2] * 0.75 + 0.14);
    });
    for (let i = 0; i < MARKS; i++) marks.setMatrixAt(i, m.makeScale(0, 0, 0));
    marks.instanceMatrix.needsUpdate = true;
    shadowsDirty = true;
  };
  const stopListening = run.on((e) => {
    if (e.type === "start") start();
    else if (e.type === "shot") {
      recoil = 1;
      a.set(e.to.x, e.to.y, e.to.z);
      if (run.weapon.id !== "wisp") tracer(muzzle, a, "#ffdf9c");
      ownFlash.until = now + 0.035;
      if (e.wall) { marks.setMatrixAt(nextMark++ % MARKS, m.makeTranslation(e.to.x, e.to.y, e.to.z)); marks.instanceMatrix.needsUpdate = true; }
    } else if (e.type === "enemyShot") {
      const i = run.enemies.indexOf(e.enemy), s = sentries[i], f = enemyFlashes[i];
      if (!s || !f) return;
      f.sprite.position.set(0.09, e.enemy.crouched ? 0.84 : 1.36, -1).applyAxisAngle(UP, e.enemy.yaw).add(s.mesh.position);
      f.sprite.scale.setScalar(0.5 + Math.random() * 0.25);
      f.until = now + 0.05;
      tracer(f.sprite.position, a.set(e.to.x, e.to.y - 0.1, e.to.z), "#ff9c7a");
    }
  });
  start();

  const q = new THREE.Quaternion(), e0 = new THREE.Euler(), offset = new THREE.Vector3(), target = new THREE.Color();
  let lightTimer = 0;
  return {
    group,
    dispose: stopListening,
    /** Returns true when the static shadow map must be redrawn. */
    update(camera: THREE.Camera, dt: number) {
      now += dt;
      run.enemies.forEach((e, i) => {
        const s = sentries[i];
        if (!s) return;
        s.mesh.rotation.y = e.yaw;
        const fall = e.diedAt === null ? 0 : Math.min(1, (run.clock - e.diedAt) / 0.38);
        const lean = (fall * fall * Math.PI) / 2.05;
        if (s.mesh.rotation.x !== lean) { s.mesh.rotation.x = lean; s.mesh.position.y = e.feet.y + fall * 0.16; shadowsDirty = true; }
      });
      for (const t of tracers) t.mesh.visible = now < t.until;
      enemyFlashes.forEach((f) => { f.sprite.visible = now < f.until; });

      // The weapon is drawn small and close, so it never pokes through walls.
      recoil *= Math.exp(-14 * dt);
      sway += run.speed * dt * 1.5;
      const walk = Math.min(1, run.speed / 5.4) * 0.007, busy = run.reloading > 0 ? Math.sin(Math.PI * Math.min(1, (1 - run.reloading / run.weapon.reloadSeconds) * 1.1)) : 0;
      const K = 0.36;
      offset.set(0.2 + Math.sin(sway) * walk, -0.215 - Math.abs(Math.cos(sway)) * walk - Math.max(0, busy) * 0.16, (run.weapon.id === "anvil" ? -0.5 : -0.56) + recoil * 0.035).multiplyScalar(K);
      weapon.position.copy(camera.position).add(offset.applyQuaternion(camera.quaternion));
      weapon.quaternion.copy(camera.quaternion).multiply(q.setFromEuler(e0.set(recoil * 0.035 - Math.max(0, busy) * 0.7, 0.03, Math.max(0, busy) * 0.35)));
      weapon.scale.setScalar(K);
      weapon.visible = !run.result || run.result.won;
      weapon.updateMatrixWorld();
      muzzle.set(0, 0.01, run.weapon.id === "anvil" ? -0.32 : -0.78).applyMatrix4(weapon.matrixWorld);
      ownFlash.sprite.visible = now < ownFlash.until;
      ownFlash.sprite.position.copy(muzzle);
      ownFlash.sprite.scale.setScalar(run.weapon.id === "wisp" ? 0.05 : 0.12);

      lightTimer -= dt;
      if (lightTimer <= 0) {
        lightTimer = 0.12;
        lightAt(camera.position, { x: 0, y: 1, z: 0 }, dockBoxes, world.lamps, rgb);
        target.setRGB(rgb[0] * 0.8 + 0.08, rgb[1] * 0.8 + 0.08, rgb[2] * 0.8 + 0.08);
      }
      weaponLight.value.lerp(target, 1 - Math.exp(-8 * dt));
      const redraw = shadowsDirty;
      shadowsDirty = false;
      return redraw;
    },
  };
}

function World({ run, running, world }: { run: SiteRun; running: RefObject<boolean>; world: DockWorld }) {
  const { camera, size, gl, scene } = useThree();
  const clock = useRef(0);
  const sun = useMemo(() => {
    const l = new THREE.DirectionalLight("#ffe3bd", 3.6);
    l.position.copy(SUN_DIRECTION).multiplyScalar(70);
    l.castShadow = true;
    l.shadow.mapSize.set(4096, 4096);
    Object.assign(l.shadow.camera, { left: -45, right: 45, top: 42, bottom: -42, near: 1, far: 150 });
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.03;
    return l;
  }, []);
  const surroundings = useMemo(createSurroundings, []);
  const actors = useRef<ReturnType<typeof createActors> | null>(null);

  useEffect(() => {
    const made = createActors(run, world);
    actors.current = made;
    scene.add(made.group);
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    scene.fog = new THREE.FogExp2("#c9d6dc", 0.0045);
    return () => { made.dispose(); scene.remove(made.group); actors.current = null; };
  }, [run, world, scene, gl]);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.fov = (2 * Math.atan(Math.tan(HORIZONTAL_FOV / 2) / (size.width / size.height)) * 180) / Math.PI;
    cam.rotation.order = "YXZ";
    cam.updateProjectionMatrix();
  }, [camera, size]);

  useFrame((_, delta) => {
    if (running.current) run.advance(delta);
    clock.current += delta;
    const eye = run.eyePosition();
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(run.pitch + run.kick.pitch, run.yaw + run.kick.yaw, 0);
    camera.updateMatrixWorld();
    surroundings.update(clock.current);
    if (actors.current?.update(camera, Math.min(delta, 0.1))) gl.shadowMap.needsUpdate = true;
  });

  return (<><primitive object={world.group} /><primitive object={surroundings.group} /><primitive object={sun} /></>);
}

export function DockScene(props: { run: SiteRun; running: RefObject<boolean>; world: DockWorld; renderScale: number }) {
  return (
    <Canvas shadows="percentage" dpr={props.renderScale} camera={{ near: 0.03, far: 700 }}
      gl={{ antialias: true, powerPreference: "high-performance", toneMappingExposure: 0.95 }}>
      <World run={props.run} running={props.running} world={props.world} />
    </Canvas>
  );
}
