"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { gsap } from "gsap";

/** Camera looks at the model from the front and slightly above. */
const DIRECTION = new THREE.Vector3(0, 0.55, 1).normalize();

/** Distance at which a model of `width` × `depth` fills the view with a margin. */
export function fitDistance(width: number, depth: number, fovDeg: number, aspect: number): number {
  const half = THREE.MathUtils.degToRad(fovDeg / 2);
  const byWidth = width / 2 / (Math.tan(half) * aspect);
  const byDepth = depth / 2 / Math.tan(half);
  return Math.max(byWidth, byDepth) * 1.12;
}

/** Fits the city on screen and flies in on first load. */
export function CameraRig({ width, depth, reducedMotion }: { width: number; depth: number; reducedMotion: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void; maxDistance: number } | null;
  const flown = useRef(false);

  useEffect(() => {
    const d = fitDistance(width, depth, camera.fov, size.width / Math.max(1, size.height));
    const end = DIRECTION.clone().multiplyScalar(d);
    if (controls) controls.maxDistance = d * 3; // pull back to see the whole city

    if (flown.current || reducedMotion) {
      if (!flown.current) camera.position.copy(end);
      flown.current = true;
      controls?.update();
      return;
    }
    flown.current = true;
    camera.position.copy(new THREE.Vector3(0, 1.4, 0.6).normalize().multiplyScalar(d * 1.5));
    const tween = gsap.to(camera.position, {
      x: end.x,
      y: end.y,
      z: end.z,
      duration: 2.8,
      ease: "power3.inOut",
      onUpdate: () => controls?.update(),
    });
    return () => {
      tween.kill();
    };
  }, [camera, controls, depth, reducedMotion, size.height, size.width, width]);

  return null;
}
