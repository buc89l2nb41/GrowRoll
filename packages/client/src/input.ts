/**
 * Keyboard + pointer input, normalized for the game loop.
 *
 * - Desktop: WASD / arrow keys move, mouse drag rotates the camera.
 * - Touch: an on-screen joystick (bottom-left) moves, dragging anywhere else
 *   rotates the camera. Each finger is tracked by pointerId, so moving and
 *   turning work at the same time.
 */
/** Pointer capture can throw if the pointer is already gone; input still works without it. */
function capture(el: HTMLElement, pointerId: number) {
  try {
    el.setPointerCapture(pointerId);
  } catch {
    /* ignore */
  }
}

export class Input {
  private keys = new Set<string>();
  /** Camera yaw in radians, controlled by pointer drag. */
  yaw = 0;

  /** Pointer currently rotating the camera (mouse or one finger). */
  private camPointer: number | null = null;
  private lastX = 0;

  /** Joystick state: analog axes in [-1, 1] (x = strafe, y = forward). */
  private stick: [number, number] = [0, 0];
  private stickPointer: number | null = null;

  constructor(target: HTMLElement) {
    window.addEventListener("keydown", (e) => {
      // Ignore OS key-repeat so a single tap does not keep "pressing".
      if (e.repeat) return;
      if (
        e.code === "ArrowUp" ||
        e.code === "ArrowDown" ||
        e.code === "ArrowLeft" ||
        e.code === "ArrowRight" ||
        e.code === "Space"
      ) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    // Releasing keys while the tab is hidden never fires keyup.
    window.addEventListener("blur", () => this.keys.clear());

    target.style.touchAction = "none";
    target.addEventListener("pointerdown", (e) => {
      if (this.camPointer !== null) return;
      this.camPointer = e.pointerId;
      this.lastX = e.clientX;
      capture(target, e.pointerId);
    });
    const endCam = (e: PointerEvent) => {
      if (e.pointerId !== this.camPointer) return;
      this.camPointer = null;
      if (target.hasPointerCapture(e.pointerId)) target.releasePointerCapture(e.pointerId);
    };
    target.addEventListener("pointerup", endCam);
    target.addEventListener("pointercancel", endCam);
    target.addEventListener("pointermove", (e) => {
      if (e.pointerId !== this.camPointer) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      this.yaw -= dx * (e.pointerType === "touch" ? 0.008 : 0.005);
    });

    // Phones/tablets get the joystick right away; touch-screen laptops get it
    // on the first real touch (maxTouchPoints alone is true on many desktops).
    if (window.matchMedia("(pointer: coarse)").matches) {
      this.createJoystick();
    } else {
      const onFirstTouch = (e: PointerEvent) => {
        if (e.pointerType !== "touch") return;
        window.removeEventListener("pointerdown", onFirstTouch, true);
        this.createJoystick();
      };
      window.addEventListener("pointerdown", onFirstTouch, true);
    }
  }

  private createJoystick() {
    if (document.getElementById("joystick")) return;
    const RADIUS = 60; // px, knob travel
    const base = document.createElement("div");
    base.id = "joystick";
    const knob = document.createElement("div");
    knob.className = "knob";
    base.appendChild(knob);
    document.body.appendChild(base);

    const hint = document.getElementById("hint");
    if (hint) {
      hint.textContent = "이동: 조이스틱 · 카메라: 화면 드래그";
      hint.style.left = "auto";
      hint.style.right = "16px";
    }

    const update = (e: PointerEvent) => {
      const r = base.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2);
      let dy = e.clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > RADIUS) {
        dx = (dx / len) * RADIUS;
        dy = (dy / len) * RADIUS;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      // Small dead zone so a resting thumb does not drift.
      const mag = Math.min(len, RADIUS) / RADIUS;
      if (mag < 0.12) {
        this.stick = [0, 0];
      } else {
        this.stick = [dx / RADIUS, -dy / RADIUS];
      }
    };
    const release = (e: PointerEvent) => {
      if (e.pointerId !== this.stickPointer) return;
      this.stickPointer = null;
      this.stick = [0, 0];
      knob.style.transform = "";
      base.classList.remove("active");
    };

    base.addEventListener("pointerdown", (e) => {
      if (this.stickPointer !== null) return;
      e.preventDefault();
      this.stickPointer = e.pointerId;
      capture(base, e.pointerId);
      base.classList.add("active");
      update(e);
    });
    base.addEventListener("pointermove", (e) => {
      if (e.pointerId === this.stickPointer) update(e);
    });
    base.addEventListener("pointerup", release);
    base.addEventListener("pointercancel", release);
  }

  /** Movement axes in [-1, 1]: x = strafe, y = forward. */
  get move(): [number, number] {
    let x = 0;
    let y = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) y += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) y -= 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) x -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) x += 1;
    x += this.stick[0];
    y += this.stick[1];
    // clamp to unit circle (keeps diagonal and joystick+keys within range)
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return [x, y];
  }
}
