export interface RollInput {
  move: [number, number];
  yaw: number;
}

/**
 * Camera-relative horizontal move direction from input axes.
 * `move` is [strafe, forward] in [-1, 1] and already diagonal-normalized,
 * so the returned vector has magnitude <= 1 (direction-independent speed).
 */
export function computeMoveDir(
  input: RollInput,
): { x: number; z: number } {
  const [mx, my] = input.move;
  if (mx === 0 && my === 0) return { x: 0, z: 0 };

  const fx = Math.sin(input.yaw);
  const fz = Math.cos(input.yaw);
  // forward = (fx, fz), right = (-fz, fx)
  return {
    x: fx * my - fz * mx,
    z: fz * my + fx * mx,
  };
}
