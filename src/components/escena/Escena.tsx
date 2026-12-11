"use client";

import {
  Environment,
  Lightformer,
  OrbitControls,
  PerformanceMonitor,
  useGLTF,
} from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, Vignette } from "@react-three/postprocessing";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Mensaje, Regalo } from "@/lib/tipos";
import { Decorados } from "./Decorados";
import { Luces } from "./Luces";
import { BASE_Y, DRACO, prepararArbol, URL_ARBOL } from "./modeloArbol";
import { Nieve } from "./Nieve";
import { esObjetoRegalo, Regalos } from "./Regalos";

export interface PropsEscena {
  mensajes: Mensaje[];
  escala: number;
  activoId: string | null;
  fijado: boolean;
  onActivar: (id: string | null, fijar?: boolean) => void;
  onListo?: () => void;
  /** Con un modal abierto la escena se congela (ahorra bateria y CPU en celulares). */
  pausado?: boolean;
  /** Regalos registrados por el dueno (ya recortados al limite del paquete). */
  regalos?: Regalo[];
  regaloActivoId?: string | null;
  onTocarRegalo?: (id: string) => void;
  /** Toque en los regalos, duende o muneco del modelo; sin funcion no son botones. */
  onRegalar?: () => void;
}

const OBJETIVO = new THREE.Vector3(0, 1.9, 0);

/** Segundos por vuelta del tren (velocidad constante). */
const SEGUNDOS_POR_VUELTA = 14;

function girarTren(tren: THREE.Object3D, dt: number) {
  tren.rotation.y += ((Math.PI * 2) / SEGUNDOS_POR_VUELTA) * Math.min(dt, 0.1);
}

function Mundo({
  mensajes,
  escala,
  activoId,
  fijado,
  onActivar,
  onListo,
  regalos = [],
  regaloActivoId = null,
  onTocarRegalo,
  onRegalar,
}: PropsEscena) {
  const gltf = useGLTF(URL_ARBOL, DRACO);
  const datos = useMemo(() => prepararArbol(gltf.scene), [gltf.scene]);
  const crecerRef = useRef<THREE.Group>(null);
  // El tren gira por codigo: la animacion exportada de Blender acelera y frena en cada vuelta
  const tren = useMemo(() => gltf.scene.getObjectByName("Tren_Pivote") ?? null, [gltf.scene]);

  useEffect(() => {
    onListo?.();
  }, [onListo]);

  useFrame((_, dt) => {
    if (tren) girarTren(tren, dt);
  });

  // crecimiento suave hacia la escala objetivo, desde la base de la isla
  useFrame((_, dt) => {
    const g = crecerRef.current;
    if (!g) return;
    const s = g.scale.x + (escala - g.scale.x) * Math.min(1, dt * 2);
    g.scale.setScalar(s);
    g.position.y = BASE_Y * (1 - s);
  });

  // los regalos, el duende y el muneco del modelo funcionan como boton "hacer un regalo"
  const encimaRegalo = useRef(false);
  const sobreModelo = (e: ThreeEvent<PointerEvent>) => {
    if (!onRegalar) return;
    const es = esObjetoRegalo(e.object);
    if (es) {
      e.stopPropagation();
      encimaRegalo.current = true;
      document.body.style.cursor = "pointer";
    } else if (encimaRegalo.current) {
      // solo se limpia el cursor que puso este manejador (no el de los decorados)
      encimaRegalo.current = false;
      document.body.style.cursor = "";
    }
  };
  const tocarModelo = (e: ThreeEvent<MouseEvent>) => {
    if (!onRegalar || !esObjetoRegalo(e.object)) return;
    e.stopPropagation();
    onRegalar();
  };

  return (
    <>
      <primitive
        object={gltf.scene}
        onPointerMove={sobreModelo}
        onPointerLeave={() => {
          if (!encimaRegalo.current) return;
          encimaRegalo.current = false;
          document.body.style.cursor = "";
        }}
        onClick={tocarModelo}
      />
      {onTocarRegalo && <Regalos escena={gltf.scene} regalos={regalos} activoId={regaloActivoId} onTocar={onTocarRegalo} />}
      {/* luces y decorados viven dentro del grupo que crece */}
      <primitive object={datos.crecer} ref={crecerRef}>
        <Luces posiciones={datos.luces} />
        <Decorados
          slots={datos.slots}
          mensajes={mensajes}
          activoId={activoId}
          fijado={fijado}
          onActivar={onActivar}
        />
      </primitive>
    </>
  );
}

/** Aleja la camara en pantallas verticales para que el arbol y la isla quepan. */
function CamaraAdaptable() {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspecto = size.width / size.height;
    // en vertical prioriza el arbol: la isla puede salirse por los lados
    const dist = aspecto >= 1.2 ? 10 : Math.min(18, 10 * (1.25 / aspecto) * 0.62);
    const dir = new THREE.Vector3(0.65, 0.32, 0.69).normalize();
    camera.position.copy(OBJETIVO).addScaledVector(dir, dist);
    camera.lookAt(OBJETIVO);
  }, [camera, size.width, size.height]);
  return null;
}

export default function Escena(props: PropsEscena) {
  const [dpr, setDpr] = useState(1.5);
  const movil = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

  return (
    <Canvas
      frameloop={props.pausado ? "demand" : "always"}
      dpr={dpr}
      camera={{ fov: 35, near: 0.1, far: 80, position: [9, 5, 10] }}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      onPointerMissed={() => props.onActivar(null, true)}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(movil ? 1.25 : 1.75)} />
      <fog attach="fog" args={["#0a1530", 16, 40]} />
      <CamaraAdaptable />
      <OrbitControls
        target={OBJETIVO}
        enablePan={false}
        enableDamping
        minDistance={6}
        maxDistance={26}
        minPolarAngle={Math.PI * 0.2}
        maxPolarAngle={Math.PI * 0.49}
        autoRotate
        autoRotateSpeed={0.35}
      />

      <hemisphereLight args={["#9db4ff", "#1a2238", 0.45]} />
      <directionalLight position={[6, 9, 5]} intensity={0.9} color="#c8d6ff" />
      <pointLight position={[0, 2.2, 0]} intensity={8} distance={6} decay={1.6} color="#ffb066" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.5} color="#ffd8a8" position={[-4, 4, 3]} scale={[4, 4, 1]} />
        <Lightformer form="rect" intensity={1.5} color="#9fb8ff" position={[5, 3, -3]} scale={[5, 3, 1]} />
        <Lightformer form="ring" intensity={1.2} color="#ffffff" position={[0, 8, 0]} scale={3} />
      </Environment>

      <Suspense fallback={null}>
        <Mundo {...props} />
      </Suspense>
      <Nieve cantidad={movil ? 700 : 1400} />

      <EffectComposer multisampling={movil ? 0 : 4}>
        <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={movil ? 0.7 : 0.9} radius={0.7} />
        <Vignette eskil={false} offset={0.25} darkness={0.55} />
      </EffectComposer>
    </Canvas>
  );
}

useGLTF.preload(URL_ARBOL, DRACO);
