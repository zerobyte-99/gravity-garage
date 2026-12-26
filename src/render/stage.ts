/** One renderer and one scene: the garage turntable and the currently loaded world. */
import type { Level } from "../game/level.ts";
import * as T from "three";
import { worldOf, type Track } from "../game/content.ts";
import type { Build } from "../game/rules.ts";
import { centerX, roadHeight, slopeX } from "../game/track.ts";
import { buildCar, MOUNTS, type CarModel } from "./car.ts";
import { HELI_RIDE } from "./heli.ts";
import { buildCourse, type Course } from "./course.ts";
import { buildEffects } from "./effects.ts";
import { lights, shade } from "./kit.ts";
import { buildPlatform } from "./platform.ts";
import { buildWeather } from "./weather.ts";
import { buildWhale } from "./whale.ts";

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b));
export const VIEWS = ["chase", "high", "driver"] as const;
export type View = (typeof VIEWS)[number];

export interface CarPose {
  position: T.Vector3; quaternion: T.Quaternion; s: number; lateral: number; speed: number; boost: boolean;
  grounded: boolean; steer: number; wheelSpin: number; wheelDrop: number[];
  /** Race time in seconds, for things that move on the course. */
  clock?: number;
  /** Helicopter only: which ring comes next. */
  ring?: number;
}
export interface Ghost { model: CarModel; s: number; spin: number }

export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(33, 1, 0.05, 480);
  const light = lights(scene);
  const garage = new T.Group();
  scene.add(garage);
  buildPlatform(garage);
  let car: CarModel | null = null;
  let carKey = "";
  let course: Course | null = null;
  let weather: ReturnType<typeof buildWeather> | null = null;
  let whale: ReturnType<typeof buildWhale> | null = null;
  const effects = buildEffects(scene);
  const raceShadow = new T.Group();
  scene.add(raceShadow);
  shade(raceShadow, 0, 0, 4.95, 7.36);
  raceShadow.visible = false;
  const ghosts = new Map<string, Ghost>();

  let racing = false;
  let yaw = 0.69,
    pitch = 0.221,
    spin = 0,
    bounce = 0,
    shake = 0,
    track: Track | null = null;
  let quality = 1;
  let air = false;
  const follow = new T.Vector3();
  let fovBoost = 0;
  let followReady = false;

  function resize() {
    const w = innerWidth,
      h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, Math.sqrt(2350000 / (w * h))) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function setCar(build: Build): CarModel {
    const { name: _name, ...look } = build;
    const key = JSON.stringify(look);
    if (key !== carKey) {
      car?.dispose();
      car = buildCar(build);
      scene.add(car.root);
      carKey = key;
    }
    return car!;
  }

  /** Screen area covered by an open panel, so the car stays in view beside or above it. */
  let inset = { right: 0, bottom: 0 };
  function garagePose() {
    const a = innerWidth / innerHeight,
      mobile = a <= 1.1,
      low = !mobile && innerHeight < 550;
    camera.fov = 31;
    camera.clearViewOffset();
    const dist = Math.max(mobile ? 9.6 : 10.65, (mobile ? 12.9 : 21.35) / a) * (low ? 1.06 : 1);
    let x = mobile ? 0 : -innerWidth * 0.09,
      y = innerHeight * (mobile ? 0.014 : low ? 0.085 : 0.052),
      far = 1;
    if (inset.right) {
      x = inset.right / 2;
      y = 0;
      far = Math.max(1, (innerWidth / (innerWidth - inset.right)) * 0.82);
    } else if (inset.bottom) {
      y = inset.bottom / 2 - 20;
      far = Math.max(1, ((innerHeight - inset.bottom) < 300 ? 300 / Math.max(160, innerHeight - inset.bottom) : 1) * 0.92);
    }
    camera.position.set(0, 1.04 + dist * far * Math.sin(pitch), dist * far * Math.cos(pitch));
    camera.lookAt(0, 1.04, 0);
    camera.setViewOffset(innerWidth, innerHeight, x, y, innerWidth, innerHeight);
    camera.updateProjectionMatrix();
    if (car) {
      car.root.position.set(0, 0, 0);
      car.root.rotation.set(0, yaw + Math.PI / 2, 0);
    }
    garage.rotation.y = yaw;
  }

  function enterGarage() {
    racing = false;
    if (car) car.root.visible = true;
    leaveWorld();
    garage.visible = true;
    scene.fog = null;
    light.hemi.color.set(0xd9ecff);
    light.hemi.groundColor.set(0xaabddc);
    light.key.color.set(0xffebd8);
    light.rim.intensity = 3.8;
    if (car) {
      car.jets.forEach((j) => (j.visible = false));
      car.setDamage(false, false);
      car.hubs.forEach((h, i) => {
        h.position.y = car!.radius;
        h.rotation.y = 0;
        car!.springs[i]!.scale.y = 1;
      });
    }
  }

  function leaveWorld() {
    course?.dispose();
    weather?.dispose();
    whale?.dispose();
    course = null;
    weather = null;
    whale = null;
    for (const g of ghosts.values()) g.model.dispose();
    ghosts.clear();
    effects.clear();
    raceShadow.visible = false;
  }

  function enterRace(t: Track, build: Build, level: Level = "normal") {
    leaveWorld();
    racing = true;
    track = t;
    garage.visible = false;
    air = build.vehicle !== "car";
    course = buildCourse(t, air, level);
    scene.add(course.root);
    const theme = course.theme;
    weather = buildWeather(scene, t, Math.min(innerWidth, innerHeight) < 600);
    if (t.world === "natt") whale = buildWhale(scene, t);
    scene.fog = new T.Fog(theme.fog, theme.fogNear, theme.fogFar);
    light.hemi.color.set(theme.hemi[0]);
    light.hemi.groundColor.set(theme.hemi[1]);
    light.key.color.set(theme.key);
    // Full rim light glares off the darker roads of the later worlds.
    light.rim.intensity = worldOf(t).rim;
    const model = setCar(build);
    model.setDamage(false, false);
    raceShadow.visible = true;
    followReady = false;
    fovBoost = 0;
    camera.clearViewOffset();
  }

  /** Mix mode drifts between two lighting moods over the run. */
  function daylight(u: number) {
    if (!course) return;
    const theme = course.theme;
    const dusk = new T.Color(theme.key).lerp(new T.Color(0xff8a5c), u);
    light.key.color.copy(dusk);
    light.hemi.color.set(theme.hemi[0]).lerp(new T.Color(0x8f86ff), u);
    (scene.fog as T.Fog).color.set(theme.fog).lerp(new T.Color(0x39235a), u * 0.6);
  }

  function placeCar(model: CarModel, p: CarPose, dt: number) {
    const up = new T.Vector3(0, 1, 0).applyQuaternion(p.quaternion);
    if (model.rotors) {
      model.root.position.copy(p.position).addScaledVector(up, -HELI_RIDE);
      model.root.quaternion.copy(p.quaternion);
      model.rotors.forEach((r) => (r.part.rotation[r.axis] = p.wheelSpin * r.rate));
      model.jets.forEach((j) => {
        j.visible = p.boost;
        j.scale.x = 1.1 + Math.random() * 0.6;
      });
      return;
    }
    const ride = model.radius + (0.42 - 9.81 / 152);
    model.root.position.copy(p.position).addScaledVector(up, -ride);
    model.root.quaternion.copy(p.quaternion);
    model.hubs.forEach((hub, i) => {
      const y = clamp(ride - p.wheelDrop[i]!, model.radius - 0.3, model.radius + 0.3);
      hub.position.y += (y - hub.position.y) * Math.min(1, dt * 30);
      if (i < 2) hub.rotation.y = -p.steer;
      model.springs[i]!.scale.y = clamp(1 - (hub.position.y - model.radius) / 0.69, 0.55, 1.4);
    });
    model.wheels.forEach((w) => (w.rotation.z = p.wheelSpin * (w.userData.sign as number)));
    model.jets.forEach((j) => {
      j.visible = p.boost;
      j.scale.x = 1.36 + Math.random() * 0.71;
    });
  }

  /** Which race camera is used: behind the car, high above, or from the driver's seat. */
  let view: View = "chase";

  function raceFrame(p: CarPose, dt: number, time: number, reduced: boolean) {
    if (!car || !course || !track) return;
    placeCar(car, p, dt);
    const ground = roadHeight(track, p.s);
    raceShadow.visible = air ? true : ground !== null && p.position.y - ground < 9;
    raceShadow.position.set(p.position.x, (ground ?? 0) + 0.062, p.position.z);
    raceShadow.rotation.y = -Math.atan(slopeX(track, p.s));

    // Chase camera: road-aligned so the horizon stays stable through any roll.
    const sl = slopeX(track, p.s);
    const aspect = camera.aspect;
    const height = p.position.y - 1.07;
    const target = new T.Vector3(p.lateral, height, 0);
    if (!followReady) follow.copy(target);
    else follow.lerp(target, 1 - Math.exp(-dt / 0.11));
    followReady = true;
    const dist = aspect < 1 ? Math.max(11, 7.75 / aspect) : 10.7;
    fovBoost += ((p.boost && !reduced ? 7 : 0) - fovBoost) * Math.min(1, dt * 6);
    camera.fov = (aspect < 1 ? 65 : clamp(53 - aspect * 4, 39, 49)) + fovBoost + (reduced ? 0 : p.speed * 0.06);
    const cx = centerX(track, p.s);
    shake = Math.max(0, shake - dt);
    const jolt = reduced ? 0 : shake * 2.4;
    camera.position.set(
      cx - sl * dist + follow.x * 0.86 + (Math.random() - 0.5) * jolt,
      5.44 + follow.y * (follow.y > 0 ? 0.72 : 0.9) + (Math.random() - 0.5) * jolt,
      p.position.z + dist,
    );
    camera.lookAt(cx + sl * 8 + follow.x * 0.71, (aspect > 1.15 ? 0.55 : 1.59) + Math.max(0, follow.y) * 0.68, p.position.z - 8);
    if (view === "high") {
      // Higher and further back with the same aim point, to see more of the road ahead.
      camera.position.y += 3.5;
      camera.position.z += 4;
      camera.lookAt(cx + sl * 8 + follow.x * 0.71, (aspect > 1.15 ? 0.55 : 1.59) + Math.max(0, follow.y) * 0.68, p.position.z - 8);
    } else if (view === "driver") {
      // Just above the bonnet. The own car is hidden so that nothing blocks the road.
      const eye = p.position.y + 0.85;
      camera.position.set(p.position.x + (Math.random() - 0.5) * jolt * 0.4, eye, p.position.z - 0.4);
      camera.lookAt(p.position.x + sl * 14, eye - 1.6, p.position.z - 14);
      raceShadow.visible = false;
    }
    if (air && view !== "driver") {
      // The camera flies along, level with the helicopter, so rings stay ahead of the nose.
      const back = view === "high" ? dist + 4 : dist;
      camera.position.set(cx - sl * back + follow.x * 0.86, p.position.y + (view === "high" ? 6 : 2.9), p.position.z + back);
      camera.lookAt(cx + sl * 8 + follow.x * 0.8, p.position.y + (view === "high" ? -0.6 : 0.5), p.position.z - 8);
    }
    car.root.visible = view !== "driver";
    camera.updateProjectionMatrix();
    if (p.boost) {
      const back = new T.Vector3(0, 0.6, 3.6).applyQuaternion(p.quaternion).add(p.position);
      effects.boost(back, new T.Vector3(0, 0, -p.speed));
    }
    course.setClock(p.clock ?? 0);
    course.setRing(p.ring ?? 0);
    course.update(time, p.s);
    weather!.update(time, camera, p.speed);
    whale?.update(time, p.s);
  }

  function setGhosts(list: { id: string; build: Build }[]) {
    for (const [id, g] of ghosts) if (!list.some((x) => x.id === id)) (g.model.dispose(), ghosts.delete(id));
    for (const x of list) {
      if (ghosts.has(x.id)) continue;
      const model = buildCar(x.build);
      model.setGhost();
      model.root.visible = false;
      scene.add(model.root);
      ghosts.set(x.id, { model, s: 0, spin: 0 });
    }
  }
  function moveGhost(id: string, position: T.Vector3, quaternion: T.Quaternion, speed: number, boost: boolean, dt: number) {
    const g = ghosts.get(id);
    if (!g) return;
    g.model.root.visible = true;
    g.spin += (speed / g.model.radius) * dt;
    const rest = g.model.radius + (0.42 - 9.81 / 152) - g.model.radius;
    placeCar(g.model, { position, quaternion, s: -position.z, lateral: 0, speed, boost, grounded: true, steer: 0, wheelSpin: g.spin, wheelDrop: [rest, rest, rest, rest] }, dt);
  }

  /** Screen position of a point; null when behind the camera. */
  function project(world: T.Vector3): { x: number; y: number } | null {
    const v = world.clone().project(camera);
    return v.z > 1 ? null : { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }

  resize();
  return {
    renderer,
    resize,
    setInset(right: number, bottom: number) {
      inset = { right, bottom };
    },
    setCar,
    enterGarage,
    enterRace,
    raceFrame,
    setView(next: View) {
      view = next;
    },
    daylight,
    setGhosts,
    moveGhost,
    project,
    effects,
    get car() {
      return car;
    },
    get course() {
      return course;
    },
    ghostPoint(id: string) {
      const g = ghosts.get(id);
      return g?.model.root.visible ? project(g.model.root.position.clone().add(new T.Vector3(0, 3.2, 0))) : null;
    },
    mountPoint(name: keyof typeof MOUNTS) {
      if (!car) return null;
      car.body.updateWorldMatrix(true, false);
      return project(car.body.localToWorld(MOUNTS[name].clone()));
    },
    /** Short squash after a part is mounted or on landing. */
    bump(amount = 0.28) {
      bounce = amount;
    },
    jolt(amount = 0.09) {
      shake = amount;
    },
    drag(dx: number, dy: number) {
      spin = dx * 0.009;
      yaw += spin;
      pitch = clamp(pitch + dy * 0.004, 0.093, 0.65);
    },
    nudge(dir: number) {
      yaw += dir * 0.13;
      spin = 0;
    },
    stopSpin() {
      spin = 0;
    },
    /** Lowers resolution on slow devices; course markers stay. */
    setQuality(q: number) {
      quality = q;
      resize();
    },
    get quality() {
      return quality;
    },
    render(now: number, dt: number, dragging: boolean, reduced: boolean) {
      if (!racing) {
        if (!dragging) {
          yaw += spin * dt * 24;
          spin *= Math.exp(-dt * 6.7);
        }
        garagePose();
      }
      if (car) {
        bounce = Math.max(0, bounce - dt);
        car.body.position.y =
          car.bodyRest + (bounce > 0 && !reduced ? Math.sin(bounce * 24) * bounce * 0.34 : 0) + (!racing && !reduced ? Math.sin(now * 0.002) * 0.014 : 0);
      }
      effects.update(dt, camera);
      renderer.render(scene, camera);
    },
    memory: () => ({ geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }),
  };
}
export type Stage = ReturnType<typeof createStage>;
