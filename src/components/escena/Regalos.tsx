"use client";

import { Html } from "@react-three/drei";
import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { memo, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Regalo } from "@/lib/tipos";

/** Figuras del modelo que quedan como decoracion (las figuras de regalo las esquivan). */
const ES_OBSTACULO = /^(Duende|Muneco_Nieve)/;

function esObstaculo(o: THREE.Object3D | null): boolean {
  for (let x = o; x; x = x.parent) if (ES_OBSTACULO.test(x.name)) return true;
  return false;
}

/** Los regalos fijos del modelo se ocultan: los reemplazan las figuras de regalo (segun el paquete). */
export function ocultarRegalosDelModelo(escena: THREE.Object3D) {
  const r = escena.getObjectByName("Regalos");
  if (r) r.visible = false;
}

/** Orden de figuras para los regalos aun libres (se repiten). */
const LIBRES = [
  "caja_roja", "caja_azul", "osito", "caja_verde", "caja_dorada", "duende", "caja_morada", "llama",
  "caja_rosa", "muneco", "caja_alta", "pinguino",
];

// ---------------------------------------------------------------- lugares bajo el arbol

interface Lugar {
  pos: THREE.Vector3;
  giro: number;
}

/**
 * Lugares para las figuras: dos anillos bajo el arbol (dentro de la via) y dos por fuera,
 * lejos del duende y el muneco del modelo. Primero los de bajo el arbol, a los costados de la pantalla.
 */
export function calcularLugares(escena: THREE.Object3D): Lugar[] {
  escena.updateMatrixWorld(true);
  const isla = escena.getObjectByName("Isla");
  const ocupados: THREE.Vector2[] = [];
  const v = new THREE.Vector3();
  escena.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !esObstaculo(m)) return;
    const pos = m.geometry.getAttribute("position");
    const paso = Math.max(1, Math.floor(pos.count / 400));
    for (let i = 0; i < pos.count; i += paso) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      ocupados.push(new THREE.Vector2(v.x, v.z));
    }
  });

  const rayo = new THREE.Raycaster();
  const abajo = new THREE.Vector3(0, -1, 0);
  const frente = Math.atan2(0.69, 0.65); // azimut de la camara inicial
  const lugares: (Lugar & { d: number })[] = [];
  for (const [radio, n, desfase, extra] of [
    [1.78, 14, 0, 0],
    [2.14, 18, 0.5, 0.05],
    [3.2, 30, 0, 0.6],
    [3.68, 34, 0.5, 0.7],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const ang = ((i + desfase) / n) * Math.PI * 2;
      const x = Math.cos(ang) * radio;
      const z = Math.sin(ang) * radio;
      const p2 = new THREE.Vector2(x, z);
      if (ocupados.some((o) => o.distanceTo(p2) < 0.36)) continue;
      let y = 0.25;
      if (isla) {
        rayo.set(new THREE.Vector3(x, 4, z), abajo);
        const hit = rayo.intersectObject(isla, true)[0];
        if (!hit || hit.point.y < 0.18) continue;
        y = hit.point.y;
      }
      let d = Math.abs(ang - frente) % (Math.PI * 2);
      if (d > Math.PI) d = Math.PI * 2 - d;
      // primero los costados de la pantalla: al frente los tapa el boton "Cuelga tu mensaje"
      d = Math.abs(d - Math.PI * 0.45);
      // mirando hacia afuera (hacia quien mira el arbol), con un poco de variacion
      const giro = -ang + Math.PI / 2 + Math.sin(i * 12.9898) * 0.35;
      lugares.push({ pos: new THREE.Vector3(x, y, z), giro, d: d + extra });
    }
  }
  lugares.sort((a, b) => a.d - b.d);
  // reparte: primero lugares muy separados entre si, luego se va llenando sin encimar
  const elegidos: Lugar[] = [];
  const usados = new Set<number>();
  for (const minimo of [2.2, 1.2, 0.62, 0.42]) {
    lugares.forEach((l, i) => {
      if (usados.has(i)) return;
      if (elegidos.some((e) => e.pos.distanceTo(l.pos) < minimo)) return;
      usados.add(i);
      elegidos.push({ pos: l.pos, giro: l.giro });
    });
  }
  return elegidos;
}

// ---------------------------------------------------------------- figuras

const mats = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, rugosidad = 0.55): THREE.MeshStandardMaterial {
  const k = `${color}-${rugosidad}`;
  let m = mats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rugosidad, metalness: 0 });
    mats.set(k, m);
  }
  return m;
}

const CAJAS: Record<string, [string, string]> = {
  caja_roja: ["#d83a3a", "#f4d27a"],
  caja_azul: ["#3a6fd8", "#f3f0e8"],
  caja_verde: ["#2f9e5a", "#d83a3a"],
  caja_dorada: ["#e0a92e", "#b8262d"],
  caja_morada: ["#8a4fd0", "#f4d27a"],
  caja_rosa: ["#ec6fa8", "#ffffff"],
  caja_alta: ["#f3f0e8", "#d83a3a"],
};

function Caja({ color, cinta, alta }: { color: string; cinta: string; alta?: boolean }) {
  const a = alta ? 0.44 : 0.3;
  const w = alta ? 0.26 : 0.34;
  return (
    <group>
      <mesh position={[0, a / 2, 0]} material={mat(color)} castShadow>
        <boxGeometry args={[w, a, w]} />
      </mesh>
      <mesh position={[0, a / 2, 0]} material={mat(cinta, 0.35)}>
        <boxGeometry args={[w + 0.006, a + 0.006, 0.055]} />
      </mesh>
      <mesh position={[0, a / 2, 0]} material={mat(cinta, 0.35)}>
        <boxGeometry args={[0.055, a + 0.006, w + 0.006]} />
      </mesh>
      {/* lazo */}
      <mesh position={[-0.05, a + 0.035, 0]} rotation={[0, 0, 0.6]} material={mat(cinta, 0.35)}>
        <torusGeometry args={[0.045, 0.016, 8, 16]} />
      </mesh>
      <mesh position={[0.05, a + 0.035, 0]} rotation={[0, 0, -0.6]} material={mat(cinta, 0.35)}>
        <torusGeometry args={[0.045, 0.016, 8, 16]} />
      </mesh>
      <mesh position={[0, a + 0.02, 0]} material={mat(cinta, 0.35)}>
        <sphereGeometry args={[0.025, 10, 8]} />
      </mesh>
    </group>
  );
}

function Ojos({ y, z, sep = 0.035, r = 0.014 }: { y: number; z: number; sep?: number; r?: number }) {
  return (
    <>
      <mesh position={[-sep, y, z]} material={mat("#111111", 0.3)}>
        <sphereGeometry args={[r, 8, 6]} />
      </mesh>
      <mesh position={[sep, y, z]} material={mat("#111111", 0.3)}>
        <sphereGeometry args={[r, 8, 6]} />
      </mesh>
    </>
  );
}

function Osito() {
  const cafe = mat("#a8703f", 0.85);
  const claro = mat("#e3c39a", 0.85);
  return (
    <group>
      <mesh position={[0, 0.13, 0]} scale={[1, 1.05, 0.9]} material={cafe}>
        <sphereGeometry args={[0.13, 16, 12]} />
      </mesh>
      <mesh position={[0, 0.12, 0.085]} scale={[1, 1.1, 0.5]} material={claro}>
        <sphereGeometry args={[0.075, 12, 10]} />
      </mesh>
      <mesh position={[0, 0.33, 0]} material={cafe}>
        <sphereGeometry args={[0.1, 16, 12]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.075, 0.415, 0]} material={cafe}>
            <sphereGeometry args={[0.038, 10, 8]} />
          </mesh>
          <mesh position={[s * 0.075, 0.415, 0.012]} material={claro}>
            <sphereGeometry args={[0.022, 10, 8]} />
          </mesh>
          {/* brazos y patas */}
          <mesh position={[s * 0.13, 0.16, 0.03]} material={cafe}>
            <sphereGeometry args={[0.045, 10, 8]} />
          </mesh>
          <mesh position={[s * 0.075, 0.035, 0.07]} material={cafe}>
            <sphereGeometry args={[0.05, 10, 8]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.31, 0.085]} material={claro}>
        <sphereGeometry args={[0.04, 10, 8]} />
      </mesh>
      <mesh position={[0, 0.322, 0.122]} material={mat("#2a1a10", 0.4)}>
        <sphereGeometry args={[0.014, 8, 6]} />
      </mesh>
      <Ojos y={0.355} z={0.088} sep={0.036} />
      {/* monito rojo */}
      <mesh position={[0, 0.245, 0.06]} rotation={[0, 0, Math.PI / 2]} material={mat("#d83a3a", 0.4)}>
        <coneGeometry args={[0.03, 0.08, 8]} />
      </mesh>
    </group>
  );
}

function Duende() {
  const piel = mat("#f2c9a0", 0.7);
  const verde = mat("#2f9e5a");
  const rojo = mat("#d83a3a");
  return (
    <group>
      <mesh position={[0, 0.12, 0]} material={verde}>
        <cylinderGeometry args={[0.07, 0.11, 0.2, 14]} />
      </mesh>
      <mesh position={[0, 0.115, 0]} material={mat("#2a1a10", 0.4)}>
        <cylinderGeometry args={[0.093, 0.096, 0.025, 14]} />
      </mesh>
      <mesh position={[0, 0.115, 0.093]} material={mat("#f4d27a", 0.3)}>
        <boxGeometry args={[0.035, 0.03, 0.01]} />
      </mesh>
      <mesh position={[0, 0.28, 0]} material={piel}>
        <sphereGeometry args={[0.075, 14, 12]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.078, 0.29, 0]} rotation={[0, 0, s * -1.1]} material={piel}>
          <coneGeometry args={[0.02, 0.06, 8]} />
        </mesh>
      ))}
      <Ojos y={0.29} z={0.066} sep={0.028} r={0.011} />
      <mesh position={[0, 0.27, 0.075]} material={mat("#e89a86", 0.6)}>
        <sphereGeometry args={[0.014, 8, 6]} />
      </mesh>
      {/* gorro con punta caida y pompon */}
      <mesh position={[0, 0.34, 0]} material={rojo}>
        <cylinderGeometry args={[0.082, 0.082, 0.025, 14]} />
      </mesh>
      <mesh position={[0.02, 0.42, -0.01]} rotation={[0.15, 0, -0.35]} material={verde}>
        <coneGeometry args={[0.075, 0.17, 14]} />
      </mesh>
      <mesh position={[0.065, 0.5, -0.025]} material={mat("#ffffff", 0.9)}>
        <sphereGeometry args={[0.025, 10, 8]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`p${s}`} position={[s * 0.04, 0.012, 0.025]} rotation={[Math.PI / 2, 0, 0]} material={rojo}>
          <capsuleGeometry args={[0.022, 0.04, 4, 8]} />
        </mesh>
      ))}
    </group>
  );
}

function Llama() {
  const lana = mat("#f1e4cf", 0.95);
  const manta = ["#d83a3a", "#f4d27a", "#2f9e5a", "#3a6fd8"];
  return (
    <group>
      <mesh position={[0, 0.17, -0.02]} scale={[0.9, 0.82, 1.2]} material={lana}>
        <sphereGeometry args={[0.13, 16, 12]} />
      </mesh>
      {/* patas */}
      {[
        [-0.05, 0.06],
        [0.05, 0.06],
        [-0.05, -0.1],
        [0.05, -0.1],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.05, z]} material={lana}>
          <cylinderGeometry args={[0.022, 0.02, 0.11, 8]} />
        </mesh>
      ))}
      {/* cuello y cabeza */}
      <mesh position={[0, 0.3, 0.08]} rotation={[0.15, 0, 0]} material={lana}>
        <cylinderGeometry args={[0.04, 0.05, 0.2, 10]} />
      </mesh>
      <mesh position={[0, 0.42, 0.1]} scale={[0.9, 0.85, 1.1]} material={lana}>
        <sphereGeometry args={[0.06, 14, 12]} />
      </mesh>
      <mesh position={[0, 0.405, 0.16]} material={mat("#e6d3b5", 0.9)}>
        <sphereGeometry args={[0.032, 10, 8]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.03, 0.49, 0.09]} rotation={[0, 0, s * -0.2]} material={lana}>
          <coneGeometry args={[0.016, 0.07, 8]} />
        </mesh>
      ))}
      <Ojos y={0.43} z={0.15} sep={0.03} r={0.011} />
      {/* manta andina a rayas */}
      {manta.map((c, i) => (
        <mesh key={c} position={[0, 0.27, -0.1 + i * 0.045]} material={mat(c, 0.8)}>
          <boxGeometry args={[0.24, 0.022, 0.045]} />
        </mesh>
      ))}
      {/* pompones en las orejas */}
      {[-1, 1].map((s) => (
        <mesh key={`o${s}`} position={[s * 0.035, 0.53, 0.09]} material={mat(s < 0 ? "#ec6fa8" : "#d83a3a", 0.9)}>
          <sphereGeometry args={[0.018, 8, 6]} />
        </mesh>
      ))}
    </group>
  );
}

function Muneco() {
  const nieve = mat("#ffffff", 0.9);
  return (
    <group>
      <mesh position={[0, 0.11, 0]} material={nieve}>
        <sphereGeometry args={[0.12, 16, 12]} />
      </mesh>
      <mesh position={[0, 0.28, 0]} material={nieve}>
        <sphereGeometry args={[0.085, 16, 12]} />
      </mesh>
      <mesh position={[0, 0.215, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat("#2f6fd8", 0.8)}>
        <torusGeometry args={[0.07, 0.022, 8, 18]} />
      </mesh>
      <mesh position={[0.05, 0.17, 0.08]} rotation={[0.4, 0, -0.2]} material={mat("#2f6fd8", 0.8)}>
        <boxGeometry args={[0.035, 0.09, 0.018]} />
      </mesh>
      <mesh position={[0, 0.28, 0.1]} rotation={[Math.PI / 2, 0, 0]} material={mat("#f08a24", 0.5)}>
        <coneGeometry args={[0.016, 0.08, 8]} />
      </mesh>
      <Ojos y={0.305} z={0.075} sep={0.03} r={0.012} />
      <mesh position={[0, 0.36, 0]} material={mat("#1d2433", 0.5)}>
        <cylinderGeometry args={[0.085, 0.085, 0.012, 16]} />
      </mesh>
      <mesh position={[0, 0.405, 0]} material={mat("#1d2433", 0.5)}>
        <cylinderGeometry args={[0.055, 0.055, 0.09, 16]} />
      </mesh>
      <mesh position={[0, 0.375, 0]} material={mat("#d83a3a", 0.5)}>
        <cylinderGeometry args={[0.057, 0.057, 0.02, 16]} />
      </mesh>
    </group>
  );
}

function Pinguino() {
  const negro = mat("#1d2433", 0.5);
  const naranja = mat("#f08a24", 0.5);
  return (
    <group>
      <mesh position={[0, 0.17, 0]} scale={[1, 1.35, 0.95]} material={negro}>
        <sphereGeometry args={[0.11, 16, 12]} />
      </mesh>
      <mesh position={[0, 0.15, 0.068]} scale={[0.78, 1.12, 0.5]} material={mat("#ffffff", 0.7)}>
        <sphereGeometry args={[0.1, 16, 12]} />
      </mesh>
      <mesh position={[0, 0.33, 0]} material={negro}>
        <sphereGeometry args={[0.07, 14, 12]} />
      </mesh>
      <mesh position={[0, 0.325, 0.05]} scale={[0.95, 0.8, 0.55]} material={mat("#ffffff", 0.7)}>
        <sphereGeometry args={[0.05, 12, 10]} />
      </mesh>
      <mesh position={[0, 0.315, 0.085]} rotation={[Math.PI / 2, 0, 0]} material={naranja}>
        <coneGeometry args={[0.018, 0.05, 8]} />
      </mesh>
      <Ojos y={0.345} z={0.06} sep={0.024} r={0.011} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.11, 0.18, 0]} rotation={[0, 0, s * 0.35]} scale={[0.35, 1, 0.7]} material={negro}>
            <sphereGeometry args={[0.07, 10, 8]} />
          </mesh>
          <mesh position={[s * 0.04, 0.012, 0.05]} scale={[1, 0.35, 1.4]} material={naranja}>
            <sphereGeometry args={[0.03, 10, 8]} />
          </mesh>
        </group>
      ))}
      {/* bufanda roja */}
      <mesh position={[0, 0.27, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat("#d83a3a", 0.8)}>
        <torusGeometry args={[0.068, 0.018, 8, 18]} />
      </mesh>
    </group>
  );
}

function Figura({ id }: { id: string }) {
  const caja = CAJAS[id];
  if (caja) return <Caja color={caja[0]} cinta={caja[1]} alta={id === "caja_alta"} />;
  if (id === "osito") return <Osito />;
  if (id === "duende") return <Duende />;
  if (id === "llama") return <Llama />;
  if (id === "muneco") return <Muneco />;
  if (id === "pinguino") return <Pinguino />;
  return <Caja color="#d83a3a" cinta="#f4d27a" />;
}

// ---------------------------------------------------------------- regalo en escena

const UnRegalo = memo(function UnRegalo({
  semilla,
  figura,
  etiqueta,
  lugar,
  activo,
  onTocar,
}: {
  semilla: string;
  figura: string;
  etiqueta: string;
  lugar: Lugar;
  activo: boolean;
  onTocar: () => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const [encima, setEncima] = useState(false);
  const fase = useMemo(() => [...semilla].reduce((h, c) => h + c.charCodeAt(0), 0) % 7, [semilla]);

  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    // aparece creciendo; resalta al pasar o si esta abierto
    const meta = encima || activo ? 1.15 : 1;
    const s = g.scale.x + (meta - g.scale.x) * Math.min(1, dt * 6);
    g.scale.setScalar(s);
    g.position.y = lugar.pos.y + (activo ? 0.04 + Math.sin(clock.elapsedTime * 3 + fase) * 0.03 : 0);
  });

  return (
    <group
      ref={ref}
      position={lugar.pos}
      rotation={[0, lugar.giro, 0]}
      scale={0.001}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onTocar();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setEncima(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setEncima(false);
        document.body.style.cursor = "";
      }}
    >
      <Figura id={figura} />
      {encima && !activo && (
        <Html position={[0, 0.62, 0]} center distanceFactor={9} zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
          <div className="whitespace-nowrap rounded-full bg-slate-950/85 px-3 py-1 text-xs font-semibold text-amber-100 shadow-lg">
            {etiqueta}
          </div>
        </Html>
      )}
    </group>
  );
});

/**
 * Regalos bajo el arbol: tantos como permite el paquete (`cupos`).
 * Los ya registrados muestran "De: ..."; los libres invitan a hacer un regalo.
 */
export function Regalos({
  escena,
  regalos,
  cupos,
  activoId,
  onTocar,
  onRegalar,
}: {
  escena: THREE.Object3D;
  regalos: Regalo[];
  cupos: number;
  activoId: string | null;
  onTocar: (id: string) => void;
  onRegalar: () => void;
}) {
  const lugares = useMemo(() => calcularLugares(escena), [escena]);
  const total = Math.min(lugares.length, Math.max(cupos, 0));
  return (
    <>
      {Array.from({ length: total }, (_, i) => {
        const r = regalos[i];
        return r ? (
          <UnRegalo
            key={r.id}
            semilla={r.id}
            figura={r.figura}
            etiqueta={`🎁 De: ${r.de}`}
            lugar={lugares[i]}
            activo={activoId === r.id}
            onTocar={() => onTocar(r.id)}
          />
        ) : (
          <UnRegalo
            key={`libre-${i}`}
            semilla={`libre-${i}`}
            figura={LIBRES[i % LIBRES.length]}
            etiqueta="🎁 Hacer un regalo"
            lugar={lugares[i]}
            activo={false}
            onTocar={onRegalar}
          />
        );
      })}
    </>
  );
}
