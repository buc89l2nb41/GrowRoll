/** Gameplay and networking constants used by both client and server. */

/** Server physics simulation frequency (Hz). */
export const TICK_RATE = 60;

/** How often the server broadcasts world snapshots to clients (Hz). */
export const SNAPSHOT_RATE = 20;

/** Max players allowed per room. */
export const MAX_PLAYERS_PER_ROOM = 8;

/** Public room of the city map. Friends' rooms are this plus ".CODE". */
export const CITY_ROOM = "city";

/** Default round duration (seconds). */
export const ROUND_DURATION = 180;

/** Online: how long the result screen stays up before the next round (seconds). */
export const ROUND_RESULT_DURATION = 10;

/** Radius of the player's ball on screen. The city shrinks around it instead. */
export const START_RADIUS = 0.5;

/** Follow camera: vertical field of view (degrees). */
export const CAMERA_FOV = 62;

/** Katamari diameter as fraction of vertical screen height. */
export const CAMERA_BALL_SCREEN_FRACTION = 1 / 4;

/** Camera height above ball center = horizontal follow distance × this. */
export const CAMERA_HEIGHT_RATIO = 0.5;
