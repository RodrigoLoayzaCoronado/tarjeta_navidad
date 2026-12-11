"use client";

import { Html, useGLTF } from "@react-three/drei";
import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { nodoDecorado } from "@/lib/catalogo";
import type { Mensaje } from "@/lib/tipos";
import { TarjetaMensaje } from "../ui/TarjetaMensaje";
import { BASE_Y, DRACO, URL_DECORADOS } from "./modeloArbol";

interface Parte {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  rel: THREE.Matrix4;
}

interface Props {
  slots: THREE.Vector3[];
  mensajes: Mensaje[];
  activoId: string | null;
  fijado: boolean;
  onActivar: (id: string | null, fijar?: boolean) => void;
}

/** Tamano de los decorados respecto al modelo de Blender. Ademas heredan la escala del arbol (crecen con el). */
const ESCALA_WEB = 0.85;

// objetos temporales reutilizados en cada cuadro
const OBJ_TMP = new THREE.Object3D();
const MAT_TMP = new THREE.Matrix4();

/** Sube las matrices a la GPU y, cada tanto, recalcula la esfera envolvente del raycast. */
function publicarInstancias(im: THREE.InstancedMesh, recalcular: boolean) {
  im.instanceMatrix.needsUpdate = true;
  if (recalcular) im.computeBoundingSphere();
}

function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967295;
}

/** Margen entre la parte baja del decorado y la nieve de la isla. */
const HOLGURA_NIEVE = 0.05;

/**
 * Posicion de cuelgue de un mensaje. Si hay mas mensajes que anclajes, se reutilizan
 * girados un poco (alternando lado) y algo hacia dentro, sin bajar: abajo esta la nieve.
 */
function posicionDe(slot: number, slots: THREE.Vector3[]): THREE.Vector3 {
  const n = slots.length;
  const p = slots[slot % n].clone();
  const vuelta = Math.floor(slot / n);
  if (vuelta > 0) {
    const lado = vuelta % 2 ? 1 : -1;
    const ang = Math.atan2(p.x, p.z) + lado * Math.ceil(vuelta / 2) * 0.16;
    const r = Math.hypot(p.x, p.z) * Math.max(0.85, 1 - 0.03 * vuelta);
    p.set(Math.sin(ang) * r, p.y, Math.cos(ang) * r);
  }
  return p;
}

export function Decorados({ slots, mensajes, activoId, fijado, onActivar }: Props) {
  const { scene } = useGLTF(URL_DECORADOS, DRACO);

  const partes = useMemo(() => {
    const mapa = new Map<string, Parte[]>();
    scene.updateMatrixWorld(true);
    for (const nodo of scene.children) {
      const inv = nodo.matrixWorld.clone().invert();
      const lista: Parte[] = [];
      nodo.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          lista.push({
            geometry: m.geometry,
            material: m.material as THREE.Material,
            rel: inv.clone().multiply(m.matrixWorld),
          });
        }
      });
      mapa.set(nodo.name, lista);
    }
    return mapa;
  }, [scene]);

  // Cuanto cuelga el decorado mas largo (desde el gancho hacia abajo), ya a escala web
  const caida = useMemo(() => {
    let max = 0;
    const caja = new THREE.Box3();
    for (const nodo of scene.children) {
      caja.setFromObject(nodo);
      max = Math.max(max, nodo.position.y - caja.min.y);
    }
    return max * ESCALA_WEB;
  }, [scene]);

  // Solo anclajes desde donde el decorado no se entierra en la nieve. El arbol crece
  // escalando desde la base de la isla, asi que la condicion no depende del tamano.
  const utiles = useMemo(() => {
    const lista = slots.filter((p) => p.y - caida >= BASE_Y + HOLGURA_NIEVE);
    return lista.length ? lista : slots;
  }, [slots, caida]);

  const porTipo = useMemo(() => {
    const g = new Map<string, Mensaje[]>();
    for (const m of mensajes) {
      const k = nodoDecorado(m.decoradoId);
      if (!partes.has(k)) continue;
      g.set(k, [...(g.get(k) ?? []), m]);
    }
    return g;
  }, [mensajes, partes]);

  const activo = mensajes.find((m) => m.id === activoId) ?? null;
  const posActivo = activo ? posicionDe(activo.slot, utiles) : null;

  return (
    <group>
      {[...porTipo.entries()].map(([nodo, lista]) => (
        <TipoDecorado
          key={nodo}
          partes={partes.get(nodo)!}
          mensajes={lista}
          slots={utiles}
          activoId={activoId}
          onActivar={onActivar}
        />
      ))}
      {activo && posActivo && (
        <Html
          position={[posActivo.x, posActivo.y - 0.5, posActivo.z]}
          center
          zIndexRange={[40, 0]}
          style={{ pointerEvents: fijado ? "auto" : "none" }}
        >
          <TarjetaMensaje key={activo.id} mensaje={activo} onCerrar={fijado ? () => onActivar(null) : undefined} />
        </Html>
      )}
    </group>
  );
}

function TipoDecorado({
  partes,
  mensajes,
  slots,
  activoId,
  onActivar,
}: {
  partes: Parte[];
  mensajes: Mensaje[];
  slots: THREE.Vector3[];
  activoId: string | null;
  onActivar: Props["onActivar"];
}) {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const capacidad = Math.max(16, Math.ceil(mensajes.length / 16) * 16);
  const vistos = useRef<Map<string, number>>(new Map());
  const escalas = useRef<Map<string, number>>(new Map());
  const montado = useRef(false);

  const base = useMemo(
    () =>
      mensajes.map((m) => {
        const p = posicionDe(m.slot, slots);
        return { id: m.id, p, ang: Math.atan2(p.x, p.z), fase: hash(m.id) * Math.PI * 2 };
      }),
    [mensajes, slots],
  );

  // Marca la hora de aparicion de los mensajes nuevos (no los de la carga inicial)
  useLayoutEffect(() => {
    const ahora = performance.now();
    for (const b of base) {
      if (!vistos.current.has(b.id)) vistos.current.set(b.id, montado.current ? ahora : -1e9);
    }
    montado.current = true;
    for (const m of refs.current) if (m) m.count = base.length;
  }, [base]);

  const cuadros = useRef(0);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const ahora = performance.now();
    base.forEach((b, i) => {
      const objetivo = b.id === activoId ? 1.3 : 1;
      const prev = escalas.current.get(b.id) ?? 1;
      const esc = prev + (objetivo - prev) * Math.min(1, dt * 10);
      escalas.current.set(b.id, esc);
      // rebote de aparicion (0.9 s)
      const edad = (ahora - (vistos.current.get(b.id) ?? -1e9)) / 900;
      const apar = edad >= 1 ? 1 : 1 - Math.pow(1 - edad, 3) * Math.cos(edad * Math.PI * 2.5);
      const o = OBJ_TMP;
      o.position.copy(b.p);
      o.rotation.set(0, b.ang, Math.sin(t * 1.1 + b.fase) * 0.06);
      o.scale.setScalar(ESCALA_WEB * esc * Math.max(0.001, apar));
      o.updateMatrix();
      partes.forEach((parte, j) => {
        const im = refs.current[j];
        if (!im) return;
        MAT_TMP.multiplyMatrices(o.matrix, parte.rel);
        im.setMatrixAt(i, MAT_TMP);
      });
    });
    // la esfera envolvente decide si el raycast (hover/clic) llega a las instancias
    const recalcular = cuadros.current++ % 30 === 0;
    refs.current.forEach((im) => im && publicarInstancias(im, recalcular));
  });

  const alPasar = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const id = e.instanceId !== undefined ? base[e.instanceId]?.id : undefined;
    if (id && e.pointerType === "mouse") {
      onActivar(id);
      document.body.style.cursor = "pointer";
    }
  };
  const alSalir = (e: ThreeEvent<PointerEvent>) => {
    if (e.pointerType === "mouse") {
      onActivar(null);
      document.body.style.cursor = "";
    }
  };
  const alTocar = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const id = e.instanceId !== undefined ? base[e.instanceId]?.id : undefined;
    if (id) onActivar(id, true);
  };

  return (
    <>
      {partes.map((parte, j) => (
        <instancedMesh
          key={`${j}-${capacidad}`}
          ref={(el) => {
            refs.current[j] = el;
          }}
          args={[parte.geometry, parte.material, capacidad]}
          count={base.length}
          frustumCulled={false}
          onPointerMove={alPasar}
          onPointerOut={alSalir}
          onClick={alTocar}
        />
      ))}
    </>
  );
}

useGLTF.preload(URL_DECORADOS, DRACO);
