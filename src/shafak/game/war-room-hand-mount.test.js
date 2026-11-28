import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { getWarRoomHandMountPose } from "./war-room-hand-mount.ts";

test("weapon mount follows animated hand position while keeping uniform world scale", () => {
  const root = new THREE.Group();
  root.position.set(2, 0.5, -3);
  root.rotation.y = 0.7;
  root.scale.setScalar(1.2);

  const rig = new THREE.Group();
  rig.scale.set(0.8, 1.1, 0.9);
  root.add(rig);

  const hand = new THREE.Group();
  hand.position.set(0.3, 0.8, -0.2);
  hand.rotation.set(0.2, -0.4, 0.1);
  hand.scale.set(0.55, 1.35, 0.8);
  rig.add(hand);

  const mount = {
    position: [0.04, -0.03, 0.08],
    rotation: [0.05, -0.1, 0.02],
    scale: 0.72,
  };
  const handOffset = [0.035, 0.055, -0.045];
  const applyPose = () => {
    const pose = getWarRoomHandMountPose(root, hand, mount, handOffset);
    const weapon = new THREE.Group();
    root.add(weapon);
    weapon.position.copy(pose.position);
    weapon.quaternion.copy(pose.quaternion);
    weapon.scale.copy(pose.scale);
    root.updateWorldMatrix(true, true);
    return { pose, weapon };
  };

  const first = applyPose();
  const firstWorldScale = first.weapon.getWorldScale(new THREE.Vector3());
  assert.ok(firstWorldScale.distanceTo(new THREE.Vector3(0.72, 0.72, 0.72)) < 1e-6);

  hand.scale.set(1.4, 0.6, 1.8);
  const second = applyPose();
  const secondWorldScale = second.weapon.getWorldScale(new THREE.Vector3());

  assert.ok(secondWorldScale.distanceTo(new THREE.Vector3(0.72, 0.72, 0.72)) < 1e-6);
  assert.ok(second.pose.position.distanceTo(first.pose.position) < 1e-6);
});
