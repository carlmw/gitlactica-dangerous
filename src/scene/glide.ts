import { settings } from "../settings";

/**
 * How much of the remaining movement to make in a frame, from 0 to 1, as the camera
 * glides to a stop. It depends on time, so a slow machine doesn't glide for longer.
 */
export function glideShare(seconds: number) {
  return 1 - Math.exp(-seconds / settings.camera.glideSeconds);
}
