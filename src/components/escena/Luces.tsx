"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { azar } from "@/lib/azar";

const PALETA = [
  new THREE.Color(1.0, 0.72, 0.38), // calida
  new THREE.Color(1.0, 0.8, 0.5),
  new THREE.Color(1.0, 0.62, 0.3),
  new THREE.Color(0.95, 0.85, 0.7),
];
const COLOR_TMP = new THREE.Color();

/** Lucecitas del arbol: una malla instanciada con parpadeo suave (brilla con el bloom). */
export function Luces({ posiciones }: { posiciones: THREE.Vector3[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const n = posiciones.length;

  const datos = useMemo(() => {
    const r = azar(posiciones.length);
    const base = posiciones.map((_, i) => PALETA[i % PALETA.length]);
    const fase = posiciones.map(() => r() * Math.PI * 2);
    const vel = posiciones.map(() => 1.2 + r() * 2.2);
    return { base, fase, vel };
  }, [posiciones]);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    posiciones.forEach((p, i) => {
      o.position.copy(p);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, datos.base[i]);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [posiciones, datos]);

  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      const k = 1.1 + 1.6 * (0.5 + 0.5 * Math.sin(t * datos.vel[i] + datos.fase[i]));
      m.setColorAt(i, COLOR_TMP.copy(datos.base[i]).multiplyScalar(k));
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} frustumCulled={false}>
      <sphereGeometry args={[0.025, 8, 6]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}
