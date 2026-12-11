"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { azar } from "@/lib/azar";

const ANCHO = 18;
const ALTO = 12;

function texturaCopo(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.4, "rgba(255,255,255,0.7)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Nieve cayendo: puntos con deriva lateral, reciclados al llegar al suelo. */
export function Nieve({ cantidad = 1400 }: { cantidad?: number }) {
  const ref = useRef<THREE.Points>(null);
  const { posiciones, vel, fase, textura } = useMemo(() => {
    const posiciones = new Float32Array(cantidad * 3);
    const vel = new Float32Array(cantidad);
    const fase = new Float32Array(cantidad);
    const r = azar(cantidad);
    for (let i = 0; i < cantidad; i++) {
      posiciones[i * 3] = (r() - 0.5) * ANCHO;
      posiciones[i * 3 + 1] = r() * ALTO - 1;
      posiciones[i * 3 + 2] = (r() - 0.5) * ANCHO;
      vel[i] = 0.25 + r() * 0.45;
      fase[i] = r() * Math.PI * 2;
    }
    return { posiciones, vel, fase, textura: texturaCopo() };
  }, [cantidad]);

  useFrame(({ clock }, dt) => {
    const pts = ref.current;
    if (!pts) return;
    const d = Math.min(dt, 0.05);
    const t = clock.elapsedTime;
    const attr = pts.geometry.attributes.position as THREE.BufferAttribute;
    const a = attr.array as Float32Array;
    for (let i = 0; i < cantidad; i++) {
      a[i * 3 + 1] -= vel[i] * d;
      a[i * 3] += Math.sin(t * 0.6 + fase[i]) * 0.12 * d;
      if (a[i * 3 + 1] < -1) a[i * 3 + 1] = ALTO - 1;
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[posiciones, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={textura}
        size={0.09}
        sizeAttenuation
        transparent
        depthWrite={false}
        opacity={0.9}
        color="#ffffff"
      />
    </points>
  );
}
