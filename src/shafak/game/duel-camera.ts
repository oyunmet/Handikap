export type DuelPoint = { x: number; z: number };
export type UprightDuelRotation = readonly [x: 0, y: number, z: 0];

export type DuelCameraPose = {
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
};

export type DuelJumpState = {
  jumpStartedTick: number;
  jumpUntilTick: number;
};

export type DuelCameraFollowState = {
  anchorPlayer: DuelPoint | null;
  anchorOpponent: DuelPoint | null;
  cameraOffset: number;
  heading: number;
};

export const DUEL_JUMP_HEIGHT = 1.12;
export const DUEL_CAMERA_HEADING = Math.PI * 7 / 8;
export const DUEL_CAMERA_REAR_SIDE_ANGLE = Math.PI * 2 / 5;
export const DUEL_CAMERA_OFFSET = 0;
export const DUEL_CAMERA_MAX_OFFSET = Math.PI / 12;
export const DUEL_CAMERA_TOUCH_FOV = 80;
export const DUEL_CAMERA_PLAYER_FRAME_WEIGHT = 0.58;
export const DUEL_CAMERA_ARENA_CENTER_Z = -0.6;
export const DUEL_CAMERA_ACTOR_EDGE_MARGIN = 1.1;
export const DUEL_CAMERA_MIN_HORIZONTAL_OFFSET = 2.8;
export const DUEL_CAMERA_MIN_VERTICAL_OFFSET = 1.35;
export const DUEL_CAMERA_OFFSETS = [
  -Math.PI / 12,
  DUEL_CAMERA_OFFSET,
  Math.PI / 12,
] as const;
export const DUEL_CAMERA_HEADINGS = [
  DUEL_CAMERA_HEADING - Math.PI / 8,
  DUEL_CAMERA_HEADING,
  DUEL_CAMERA_HEADING + Math.PI / 8,
] as const;

export function getNextDuelCameraHeading(currentHeading: number) {
  const currentIndex = DUEL_CAMERA_HEADINGS.findIndex((heading) => Math.abs(heading - currentHeading) < 1e-6);
  return DUEL_CAMERA_HEADINGS[(currentIndex + 1 + DUEL_CAMERA_HEADINGS.length) % DUEL_CAMERA_HEADINGS.length];
}

export function clampDuelCameraOffset(offset: number) {
  if (!Number.isFinite(offset)) return DUEL_CAMERA_OFFSET;
  return Math.max(-DUEL_CAMERA_MAX_OFFSET, Math.min(DUEL_CAMERA_MAX_OFFSET, offset));
}

export function getNextDuelCameraOffset(currentOffset: number) {
  const currentIndex = DUEL_CAMERA_OFFSETS.findIndex((offset) => Math.abs(offset - currentOffset) < 1e-6);
  return DUEL_CAMERA_OFFSETS[(currentIndex + 1 + DUEL_CAMERA_OFFSETS.length) % DUEL_CAMERA_OFFSETS.length];
}

export function getDuelCameraFollowHeading(
  player: DuelPoint,
  opponent: DuelPoint,
  cameraOffset = DUEL_CAMERA_OFFSET,
) {
  const facing = getDuelFacingAngle(player, opponent);
  const candidates = [
    facing + DUEL_CAMERA_REAR_SIDE_ANGLE,
    facing - DUEL_CAMERA_REAR_SIDE_ANGLE,
  ];
  const distanceToArenaView = (heading: number) => Math.abs(Math.atan2(
    Math.sin(heading - DUEL_CAMERA_HEADING),
    Math.cos(heading - DUEL_CAMERA_HEADING),
  ));
  const rearSideHeading = distanceToArenaView(candidates[0]) <= distanceToArenaView(candidates[1])
    ? candidates[0]
    : candidates[1];
  return rearSideHeading + clampDuelCameraOffset(cameraOffset);
}

export function createDuelCameraFollowState(): DuelCameraFollowState {
  return {
    anchorPlayer: null,
    anchorOpponent: null,
    cameraOffset: DUEL_CAMERA_OFFSET,
    heading: DUEL_CAMERA_HEADING,
  };
}

export function updateDuelCameraFollowHeading(
  state: DuelCameraFollowState,
  player: DuelPoint | null,
  opponent: DuelPoint | null,
  cameraOffset = DUEL_CAMERA_OFFSET,
) {
  const offset = clampDuelCameraOffset(cameraOffset);
  if (!player || !opponent) {
    state.anchorPlayer = null;
    state.anchorOpponent = null;
    state.cameraOffset = offset;
    state.heading = DUEL_CAMERA_HEADING + offset;
    return state.heading;
  }

  if (!state.anchorPlayer || !state.anchorOpponent) {
    state.anchorPlayer = { x: player.x, z: player.z };
    state.anchorOpponent = { x: opponent.x, z: opponent.z };
    state.cameraOffset = offset;
    state.heading = getDuelCameraFollowHeading(state.anchorPlayer, state.anchorOpponent, offset);
    return state.heading;
  }

  if (Math.abs(state.cameraOffset - offset) > 1e-5) {
    state.cameraOffset = offset;
    state.heading = getDuelCameraFollowHeading(state.anchorPlayer, state.anchorOpponent, offset);
  }
  return state.heading;
}

export function getDuelCameraFramingDistance(
  player: DuelPoint,
  opponent: DuelPoint,
  aspect: number,
  verticalFovDegrees: number,
  minimumDistance = 6.2,
  cameraHeading = DUEL_CAMERA_HEADING,
) {
  const safeAspect = Number.isFinite(aspect) ? Math.max(0.25, Math.min(2.4, aspect)) : 0.46;
  const safeFov = Number.isFinite(verticalFovDegrees)
    ? Math.max(35, Math.min(100, verticalFovDegrees))
    : DUEL_CAMERA_TOUCH_FOV;
  const heading = Number.isFinite(cameraHeading) ? cameraHeading : DUEL_CAMERA_HEADING;
  const sideX = -Math.cos(heading);
  const sideZ = Math.sin(heading);
  const centerX = player.x * DUEL_CAMERA_PLAYER_FRAME_WEIGHT
    + opponent.x * (1 - DUEL_CAMERA_PLAYER_FRAME_WEIGHT);
  const centerZ = (player.z + opponent.z) * 0.5;
  const playerOffset = (player.x - centerX) * sideX + (player.z - centerZ) * sideZ;
  const opponentOffset = (opponent.x - centerX) * sideX + (opponent.z - centerZ) * sideZ;
  const horizontalFov = 2 * Math.atan(Math.tan((safeFov * Math.PI) / 360) * safeAspect);
  const requiredHalfWidth = Math.max(Math.abs(playerOffset), Math.abs(opponentOffset))
    + DUEL_CAMERA_ACTOR_EDGE_MARGIN;
  const requiredDistance = requiredHalfWidth / Math.tan(horizontalFov * 0.5);
  const safeMinimum = Number.isFinite(minimumDistance) ? Math.max(0, minimumDistance) : 6.2;
  return Math.max(safeMinimum, requiredDistance);
}

export function getDuelJumpHeight(actor: DuelJumpState, tick: number) {
  const duration = actor.jumpUntilTick - actor.jumpStartedTick;
  if (
    !Number.isFinite(tick)
    || !Number.isFinite(duration)
    || duration <= 0
    || tick < actor.jumpStartedTick
    || tick >= actor.jumpUntilTick
  ) return 0;
  const progress = Math.max(0, Math.min(1, (tick - actor.jumpStartedTick) / duration));
  return Math.sin(progress * Math.PI) * DUEL_JUMP_HEIGHT;
}

export function getDuelFacingAngle(actor: DuelPoint, opponent: DuelPoint) {
  return Math.atan2(opponent.x - actor.x, opponent.z - actor.z);
}

export function getUprightDuelRotation(yaw: number): UprightDuelRotation {
  return [0, Number.isFinite(yaw) ? yaw : 0, 0];
}

export function getDuelCameraPose(
  player: DuelPoint,
  opponent: DuelPoint,
  cameraBack = 7.2,
  shoulderOffset = 0.45,
  jumpLift = 0,
  cameraHeading = DUEL_CAMERA_HEADING,
): DuelCameraPose {
  const heading = Number.isFinite(cameraHeading) ? cameraHeading : Math.PI;
  const forwardX = Math.sin(heading);
  const forwardZ = Math.cos(heading);
  const sideX = -forwardZ;
  const sideZ = forwardX;
  const centerX = player.x * DUEL_CAMERA_PLAYER_FRAME_WEIGHT
    + opponent.x * (1 - DUEL_CAMERA_PLAYER_FRAME_WEIGHT);
  const centerZ = (player.z + opponent.z) * 0.5;
  const baseOffsetX = -forwardX * cameraBack + sideX * shoulderOffset;
  const baseOffsetZ = -forwardZ * cameraBack + sideZ * shoulderOffset;

  return {
    position: {
      x: centerX + baseOffsetX,
      y: 2.6 + jumpLift * 0.16,
      z: centerZ + baseOffsetZ,
    },
    target: {
      x: centerX,
      y: 1.05 + jumpLift * 0.35,
      z: centerZ,
    },
  };
}

export function getUprightDuelCameraPosition(
  position: { x: number; y: number; z: number },
  target: { x: number; y: number; z: number },
  preferredOffset: { x: number; z: number },
) {
  let offsetX = position.x - target.x;
  let offsetZ = position.z - target.z;
  let horizontalDistance = Math.hypot(offsetX, offsetZ);

  if (!Number.isFinite(horizontalDistance) || horizontalDistance < DUEL_CAMERA_MIN_HORIZONTAL_OFFSET) {
    offsetX = preferredOffset.x;
    offsetZ = preferredOffset.z;
    horizontalDistance = Math.hypot(offsetX, offsetZ);
    if (!Number.isFinite(horizontalDistance) || horizontalDistance < 1e-4) {
      offsetX = -Math.sin(DUEL_CAMERA_HEADING);
      offsetZ = -Math.cos(DUEL_CAMERA_HEADING);
      horizontalDistance = Math.hypot(offsetX, offsetZ);
    }
    const scale = DUEL_CAMERA_MIN_HORIZONTAL_OFFSET / horizontalDistance;
    offsetX *= scale;
    offsetZ *= scale;
  }

  const targetY = Number.isFinite(target.y) ? target.y : 0;
  const positionY = Number.isFinite(position.y) ? position.y : targetY + DUEL_CAMERA_MIN_VERTICAL_OFFSET;
  return {
    x: target.x + offsetX,
    y: Math.max(positionY, targetY + DUEL_CAMERA_MIN_VERTICAL_OFFSET),
    z: target.z + offsetZ,
  };
}

export function getDuelOrbitCameraPosition(
  current: { x: number; y: number; z: number },
  desired: { x: number; y: number; z: number },
  lookAt: { x: number; y: number; z: number },
  amount: number,
) {
  const blend = Number.isFinite(amount) ? Math.max(0, Math.min(1, amount)) : 1;
  const currentX = current.x - lookAt.x;
  const currentZ = current.z - lookAt.z;
  const desiredX = desired.x - lookAt.x;
  const desiredZ = desired.z - lookAt.z;
  const currentRadius = Math.hypot(currentX, currentZ);
  const desiredRadius = Math.hypot(desiredX, desiredZ);

  if (currentRadius < 1e-4 || desiredRadius < 1e-4) {
    return {
      x: current.x + (desired.x - current.x) * blend,
      y: current.y + (desired.y - current.y) * blend,
      z: current.z + (desired.z - current.z) * blend,
    };
  }

  const currentAngle = Math.atan2(currentZ, currentX);
  const desiredAngle = Math.atan2(desiredZ, desiredX);
  const angleDelta = Math.atan2(
    Math.sin(desiredAngle - currentAngle),
    Math.cos(desiredAngle - currentAngle),
  );
  const angle = currentAngle + angleDelta * blend;
  const radius = currentRadius + (desiredRadius - currentRadius) * blend;

  return {
    x: lookAt.x + Math.cos(angle) * radius,
    y: current.y + (desired.y - current.y) * blend,
    z: lookAt.z + Math.sin(angle) * radius,
  };
}

export function getDuelCameraRelativeInput(x: number, y: number, cameraHeading = DUEL_CAMERA_HEADING) {
  const heading = Number.isFinite(cameraHeading) ? cameraHeading : DUEL_CAMERA_HEADING;
  const forwardX = Math.sin(heading);
  const forwardZ = Math.cos(heading);
  const sideX = -forwardZ;
  const sideZ = forwardX;
  const worldX = sideX * x + forwardX * y;
  const worldZ = sideZ * x + forwardZ * y;
  const length = Math.hypot(worldX, worldZ);
  const scale = length > 1 ? 1 / length : 1;
  return { x: worldX * scale, z: worldZ * scale };
}
