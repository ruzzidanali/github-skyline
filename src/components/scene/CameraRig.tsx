"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { gsap } from "gsap";
import { clampToMap, keyRole, keyStep, VIEW_LIMITS, type Keys, type View } from "@/lib/camera/explore";
import { listener } from "@/lib/sound/zones";

/** Camera looks at the model from the front and slightly above. */
const DIRECTION = new THREE.Vector3(0, 0.55, 1).normalize();

/** Distance at which a model of `width` × `depth` fills the view with a margin. */
export function fitDistance(width: number, depth: number, fovDeg: number, aspect: number): number {
  const half = THREE.MathUtils.degToRad(fovDeg / 2);
  const byWidth = width / 2 / (Math.tan(half) * aspect);
  const byDepth = depth / 2 / Math.tan(half);
  return Math.max(byWidth, byDepth) * 1.12;
}

type Controls = { target: THREE.Vector3; update: () => void; maxDistance: number };

/**
 * Board view: fits the board on screen, flies in on first load, and flies back to it when you
 * leave Explore. Explore view: free to roam the whole map, with WASD / arrow keys to fly.
 */
export function CameraRig({ width, depth, view, reducedMotion }: { width: number; depth: number; view: View; reducedMotion: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as Controls | null;
  const flown = useRef(false);
  const lastView = useRef<View>(view);
  const keys = useRef<Keys>({ forward: false, back: false, left: false, right: false, fast: false });

  // Board framing: first-load flight, and the way back from Explore.
  useEffect(() => {
    const d = fitDistance(width, depth, camera.fov, size.width / Math.max(1, size.height));
    if (controls) controls.maxDistance = view === "explore" ? VIEW_LIMITS.explore.maxDistance : d * 3;
    const back = lastView.current === "explore" && view === "board";
    lastView.current = view;
    if (view === "explore") return;
    const end = DIRECTION.clone().multiplyScalar(d);
    // After the first flight, the board view only moves the camera when you come back from
    // Explore; resizing or switching years keeps wherever you have orbited to.
    if (flown.current && !back) {
      controls?.update();
      return;
    }
    if (reducedMotion) {
      camera.position.copy(end);
      controls?.target.set(0, 0, 0);
      flown.current = true;
      controls?.update();
      return;
    }
    const first = !flown.current;
    flown.current = true;
    if (first) camera.position.copy(new THREE.Vector3(0, 1.4, 0.6).normalize().multiplyScalar(d * 1.5));
    const tl = gsap.timeline({ onUpdate: () => controls?.update() });
    tl.to(camera.position, { x: end.x, y: end.y, z: end.z, duration: first ? 2.8 : 1.6, ease: "power3.inOut" }, 0);
    if (controls) tl.to(controls.target, { x: 0, y: 0, z: 0, duration: first ? 2.8 : 1.6, ease: "power3.inOut" }, 0);
    return () => {
      tl.kill();
    };
  }, [camera, controls, depth, reducedMotion, size.height, size.width, width, view]);

  // Keyboard flying, only in Explore and never while typing in a field.
  useEffect(() => {
    if (view !== "explore") return;
    const set = (e: KeyboardEvent, down: boolean) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      const role = keyRole(e.code);
      if (!role) return;
      keys.current[role] = down;
      if (role !== "fast") e.preventDefault(); // arrows would scroll the page
    };
    const onDown = (e: KeyboardEvent) => set(e, true);
    const onUp = (e: KeyboardEvent) => set(e, false);
    const reset = () => (keys.current = { forward: false, back: false, left: false, right: false, fast: false });
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", reset);
      reset();
    };
  }, [view]);

  useFrame((_, dt) => {
    // Tell the soundscape where we are looking and how close we are.
    if (controls) {
      listener.x = controls.target.x;
      listener.z = controls.target.z;
      listener.distance = camera.position.distanceTo(controls.target);
    }
    if (view !== "explore" || !controls) return;
    const t = controls.target;
    const step = keyStep(keys.current, t.x - camera.position.x, t.z - camera.position.z, camera.position.distanceTo(t), Math.min(dt, 0.1));
    // Keep what you look at on the map; move the camera by however much the target moved.
    const next = clampToMap(t.x + step.dx, t.z + step.dz);
    const mx = next.x - t.x;
    const mz = next.z - t.z;
    if (mx || mz) {
      t.x += mx;
      t.z += mz;
      camera.position.x += mx;
      camera.position.z += mz;
    }
    // Panning with the mouse can also push the target off the map; pull it back.
    if (t.y !== 0) t.y = 0;
  });

  return null;
}
