import {
  type BufferGeometry, Color, DynamicDrawUsage, InstancedMesh, type Material, Matrix4,
} from "three";

export type InstancePool = ReturnType<typeof createInstancePool>;

/**
 * Draws up to `capacity` copies of a shape in one draw call. Each frame, call
 * `clear`, `add` each copy, then `finish`. Only the copies in use are sent to the
 * graphics card.
 */
export function createInstancePool(geometry: BufferGeometry, material: Material, capacity: number) {
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  // The shader is built once, so colours have to exist from the start.
  mesh.setColorAt(0, new Color());
  mesh.instanceColor?.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;

  return {
    mesh,
    clear() {
      mesh.count = 0;
    },
    add(matrix: Matrix4, colour: Color) {
      if (mesh.count >= capacity) return;
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.setColorAt(mesh.count, colour);
      mesh.count++;
    },
    finish() {
      if (mesh.count === 0) return;
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
        if (!attribute) continue;
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, mesh.count * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
