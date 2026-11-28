import * as THREE from "three";

export type WarRoomHandMountDefinition = {
  position: readonly [number, number, number];
  rotation: readonly [number, number, number];
  scale: number;
};

export type WarRoomHandMountPose = {
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  scale: THREE.Vector3;
};

const safeScale = (value: number) => Math.max(0.01, Math.abs(value));

/**
 * Follows a hand's animated position without inheriting its animated scale.
 * The weapon stays a child of the stable actor root, so arm clips cannot stretch it.
 */
export function getWarRoomHandMountPose(
  root: THREE.Object3D,
  hand: THREE.Object3D,
  mount: WarRoomHandMountDefinition,
  handOffset: readonly [number, number, number] = [0, 0, 0],
): WarRoomHandMountPose {
  root.updateWorldMatrix(true, true);
  hand.updateWorldMatrix(true, false);

  const handWorldPosition = hand.getWorldPosition(new THREE.Vector3());
  const handWorldRotation = hand.getWorldQuaternion(new THREE.Quaternion());
  const localOffset = new THREE.Vector3(
    mount.position[0] + handOffset[0],
    mount.position[1] + handOffset[1],
    mount.position[2] + handOffset[2],
  ).applyQuaternion(handWorldRotation);
  const position = root.worldToLocal(handWorldPosition.add(localOffset));
  const rootWorldScale = root.getWorldScale(new THREE.Vector3());

  return {
    position,
    quaternion: new THREE.Quaternion().setFromEuler(
      new THREE.Euler(...mount.rotation),
    ),
    scale: new THREE.Vector3(
      mount.scale / safeScale(rootWorldScale.x),
      mount.scale / safeScale(rootWorldScale.y),
      mount.scale / safeScale(rootWorldScale.z),
    ),
  };
}
