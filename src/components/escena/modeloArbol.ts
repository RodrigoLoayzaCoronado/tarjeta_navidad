import * as THREE from "three";

export const URL_ARBOL = "/modelos/arbol.glb";
export const URL_DECORADOS = "/modelos/decorados.glb";
export const DRACO = "/draco/";

/** Altura de la superficie de la isla (el arbol crece desde aqui). */
export const BASE_Y = 0.25;

export interface DatosArbol {
  /** Grupo con el arbol (tronco, pisos, copa, estrella); se escala para "crecer". */
  crecer: THREE.Group;
  /** Posiciones de cuelgue en el espacio del grupo `crecer`, ya en orden de llenado. */
  slots: THREE.Vector3[];
  /** Posiciones de las luces en el espacio del grupo `crecer`. */
  luces: THREE.Vector3[];
}

const ES_ARBOL = /^(Arbol_|Piso_)/;

/**
 * Orden de llenado: recorre los anclajes con un salto coprimo con su cantidad,
 * asi los primeros mensajes quedan repartidos por todo el arbol y no en un piso.
 */
function ordenDeLlenado(n: number): number[] {
  let salto = Math.round(n * 0.618);
  const mcd = (a: number, b: number): number => (b ? mcd(b, a % b) : a);
  while (mcd(salto, n) !== 1) salto++;
  return Array.from({ length: n }, (_, i) => (i * salto) % n);
}

/** Prepara la escena del GLB una sola vez (muta `escena`; repetir la llamada devuelve lo mismo). */
export function prepararArbol(escena: THREE.Object3D): DatosArbol {
  const previo = escena.userData.datosArbol as DatosArbol | undefined;
  if (previo) return previo;
  escena.updateMatrixWorld(true);

  const crecer = new THREE.Group();
  crecer.name = "Crecer";
  for (const nodo of [...escena.children]) {
    if (ES_ARBOL.test(nodo.name)) crecer.add(nodo); // la raiz es identidad: se conserva la posicion
  }
  // `crecer` se monta aparte en la escena de React (no como hijo del GLB)
  crecer.updateMatrixWorld(true);

  const anclajes: THREE.Object3D[] = [];
  const luces: THREE.Vector3[] = [];
  crecer.traverse((o) => {
    if (o.name.startsWith("Slot_")) anclajes.push(o);
    if (o.name.startsWith("Luces_Piso_")) {
      const p = o.userData.puntos as number[] | undefined;
      if (!p) return;
      // Las posiciones vienen en ejes de Blender (Z arriba): (x, y, z) -> (x, z, -y)
      for (let i = 0; i + 2 < p.length; i += 3) {
        luces.push(new THREE.Vector3(p[i], p[i + 2], -p[i + 1]).applyMatrix4(o.matrixWorld));
      }
    }
  });
  anclajes.sort((a, b) => a.name.localeCompare(b.name));
  const posiciones = anclajes.map((a) => a.getWorldPosition(new THREE.Vector3()));
  const slots = ordenDeLlenado(posiciones.length).map((i) => posiciones[i]);

  // la estrella brilla por encima del umbral del bloom
  crecer.traverse((o) => {
    const m = o as THREE.Mesh;
    const mat = m.isMesh ? (m.material as THREE.MeshStandardMaterial) : null;
    if (mat?.name === "Estrella") mat.toneMapped = false;
  });

  const datos: DatosArbol = { crecer, slots, luces };
  escena.userData.datosArbol = datos;
  return datos;
}

/** Escala del arbol segun mensajes aprobados: nace al 70 % y llega al 100 %. */
export function escalaCrecimiento(aprobados: number, completo: number): number {
  return 0.7 + 0.3 * Math.min(1, aprobados / completo);
}
