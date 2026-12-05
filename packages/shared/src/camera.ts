/**
 * Follow camera offset so the katamari subtends a target fraction of screen height.
 * `heightRatio` lifts the camera; we compensate so vertical screen size stays stable.
 */
export function cameraFollowOffset(
  ballRadius: number,
  verticalFovDeg: number,
  screenFraction: number,
  heightRatio: number,
): { dist: number; height: number } {
  const fovRad = (verticalFovDeg * Math.PI) / 180;
  const elevatedFactor = Math.sqrt(1 + heightRatio * heightRatio);
  const framingRadius = ballRadius * elevatedFactor;
  const lookDist = framingRadius / Math.tan((fovRad * screenFraction) / 2);
  const dist = lookDist / elevatedFactor;
  return { dist, height: dist * heightRatio };
}
