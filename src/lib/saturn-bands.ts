const RADIUS = 65.5;
const CENTER = 320;
const TILT = Math.PI / 6;
const DEG = Math.PI / 180;

export const SATURN_BANDS = [
  { latitude: -7, color: "#fd993c" },
  { latitude: 15, color: "#ffa557" },
  { latitude: 46, color: "#ffb981" },
  { latitude: 74, color: "#fcd0aa" },
] as const;

/** Visible projection of a northern spherical cap, viewed 30° above its equator. */
export function saturnCapPath(latitude: number): string {
  const phi = Math.max(-90, Math.min(90, latitude)) * DEG;
  const sin = Math.sin(phi);
  const cos = Math.cos(phi);
  const tiltSin = Math.sin(TILT);
  const tiltCos = Math.cos(TILT);
  const fullCircle = `M${CENTER - RADIUS} ${CENTER}a${RADIUS} ${RADIUS} 0 1 0 ${RADIUS * 2} 0a${RADIUS} ${RADIUS} 0 1 0 ${-RADIUS * 2} 0Z`;
  if (latitude <= -60) return fullCircle;
  if (latitude >= 90) return "";

  // A latitude circle projects to an ellipse. Keep only its front-facing arc;
  // the rest of the cap is bounded by the sphere's limb, not a translated oval.
  const allVisible = latitude >= 60;
  const extent = allVisible ? Math.PI : Math.acos(-Math.tan(phi) * Math.tan(TILT));
  const points = Array.from({ length: 65 }, (_, i) => {
    const theta = -extent + (2 * extent * i) / 64;
    const x = RADIUS * cos * Math.sin(theta);
    const y = RADIUS * (sin * tiltCos - cos * Math.cos(theta) * tiltSin);
    return `${(CENTER + x).toFixed(3)} ${(CENTER - y).toFixed(3)}`;
  });
  const edge = allVisible ? "" : `A${RADIUS} ${RADIUS} 0 ${latitude < 0 ? 1 : 0} 0 ${points[0]}`;
  return `M${points.join("L")}${edge}Z`;
}
