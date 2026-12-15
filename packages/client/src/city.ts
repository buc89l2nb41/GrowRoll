import { ROUND_DURATION, computeMoveDir, type RoundResult } from "@growroll/shared";
import { Beetle } from "./beetle.js";
import { awardsOf, formatShare, teamLevelOf, teamTitleOf } from "./cityAwards.js";
import { CityOnline } from "./cityOnline.js";
import { save, store } from "./citySave.js";
import { CitySound } from "./citySound.js";
import { CityUi, levelOf, type Action } from "./cityUi.js";
import { CityView, PITCH_RANGE } from "./cityView.js";
import { CITY_PROPS, CityWorld, type Pickup } from "./cityWorld.js";
import { Effects } from "./effects.js";
import { Input } from "./input.js";

/** City mode (docs/CONCEPT.md): menu, rounds, orders, and playing with others. */

const SERVER_URL = import.meta.env.PROD ? "wss://growroll.testadd.party" : (import.meta.env.VITE_SERVER_URL ?? "ws://localhost:8080");
/** A finished order swells the ball by this much. */
const ORDER_BONUS = 1.07;
/** Behind the menu the beetle rolls on its own, starting with a ball this wide. */
const DEMO_RADIUS = 0.16;

/** Tells unnamed players apart. */
const GUEST = `쇠똥구리 ${1 + Math.floor(Math.random() * 99)}`;

type Mode = "menu" | "play" | "pause" | "result";

export function startCity(): void {
  const world = new CityWorld();
  const view = new CityView(document.getElementById("app")!, world);
  const { renderer, icons } = view;
  const input = new Input(renderer.domElement);
  input.pitchRange = PITCH_RANGE;
  const beetle = new Beetle(view.scene, input.yaw);
  const effects = new Effects(view.scene);
  const sound = new CitySound(save.sound);
  const ui = new CityUi((id) => icons.get(id), act);

  let mode: Mode = "menu";
  /** Seconds left in the round, or until the next one on the online result screen. */
  let left = ROUND_DURATION;
  let count = 0;
  let orders = 0;
  /** Volume taken from bigger balls by bumping them. */
  let gain = 0;
  /** Rolled up the one UFO. */
  let ufo = false;
  /** Highest title reached this round, so shrinking and growing back does not cheer twice. */
  let level = 0;
  /** Same for the title of everybody together. */
  let teamLevel = 0;
  let order = { prop: 0, got: 0, need: 1 };
  let online: CityOnline | null = null;
  /** Number of the friends' room, if any. */
  let code = "";
  let rankIn = 0;
  let quiet = 0;
  /** Where the beetle heads behind the menu. */
  let demoYaw = 0.4;
  let demoThink = 0;

  // ---- Rounds
  function begin(seconds = ROUND_DURATION, spawn: [number, number] = [0, 0]): void {
    world.reset(ROUND_DURATION - seconds, ...spawn);
    view.reset();
    input.pitch = 0;
    left = seconds;
    count = orders = gain = 0;
    ufo = false;
    level = levelOf(world.radius * 2);
    teamLevel = teamLevelOf(world.cleared);
    mode = "play";
    view.aside = false;
    newOrder();
    ui.showPlay(code, online !== null);
    ui.setRanking(null);
    if (save.rounds === 0) {
      ui.toast("내 공보다 작은 것이 붙습니다");
      ui.toast(matchMedia("(pointer: coarse)").matches ? "왼쪽 조이스틱으로 굴리세요" : "WASD나 방향키로 굴리세요", undefined, true);
    } else ui.toast("굴려!", undefined, true);
    sound.cheer();
  }

  function demo(): void {
    world.reset();
    world.radius = DEMO_RADIUS;
    view.reset();
    left = ROUND_DURATION * 0.65;
  }

  function showMenu(): void {
    online?.leave();
    online = null;
    code = "";
    mode = "menu";
    demo();
    view.aside = true;
    ui.showMenu();
  }

  function join(room: string): void {
    code = room;
    ui.showMessage("들어가는 중", "도시로 가는 길을 찾고 있습니다.", "그만두기");
    online?.leave();
    online = new CityOnline(SERVER_URL, view, world, save.name || GUEST, room, {
      round: begin,
      end: (results, nextIn) => {
        finish(results);
        left = nextIn;
      },
      lost: (reason) => {
        online = null;
        code = "";
        if (mode === "play" || mode === "pause") {
          mode = "play";
          ui.showPlay("", false);
          ui.setRanking(null);
          ui.toast("연결이 끊겨 혼자 굴립니다");
        } else {
          ui.showMessage(
            reason === "full" ? "방이 꽉 찼습니다" : "연결하지 못했습니다",
            reason === "full" ? "한 방에는 8명까지 들어갑니다." : "지금은 혼자 굴리기만 할 수 있습니다. 잠시 뒤 다시 해 보세요.",
          );
        }
      },
      took: (from, volume) => {
        gain += volume;
        sound.cheer();
        ui.toast(`${from ? `${from} 님` : "큰 공"}에게서 크기를 빼앗았습니다!`, undefined, true);
      },
      gave: (to) => {
        sound.ouch();
        ui.toast(`앗! ${to || "누군가"} 님이 크기를 빼앗아 갔습니다`);
      },
      ufo: (by) => {
        sound.cheer(true);
        ui.toast(`${by || "누군가"} 님이 UFO를 굴렸습니다!`, "ufo", true);
      },
    });
  }

  const rolled = (): [number, number][] =>
    CITY_PROPS.map((_, i): [number, number] => [i, view.taken(i)])
      .filter(([, n]) => n > 0)
      .reverse();

  /** `results` come from the server online; alone there are none. */
  function finish(results: RoundResult[]): void {
    const me = online?.playerId ?? null;
    const ranking = results.map((r) => ({ name: r.name, radius: r.radius, me: r.playerId === me }));
    const awards = results.length > 1 ? awardsOf(results, me) : [];
    // Joined during the result screen: nothing was rolled yet.
    const played = mode === "play" || mode === "pause";
    mode = "result";
    const diameter = world.radius * 2;
    const isBest = played && count > 0 && diameter > save.best;
    if (isBest) save.best = diameter;
    if (played) {
      save.rounds++;
      for (const [i, n] of rolled()) save.album[CITY_PROPS[i]!.id] = (save.album[CITY_PROPS[i]!.id] ?? 0) + n;
      store();
      sound.cheer(true);
    }
    ui.showPlay(code, online !== null);
    ui.showReceipt({ diameter, count, orders, items: rolled(), isBest, ranking, online: online !== null, cleared: world.cleared, awards });
  }

  // ---- Orders: "bring 6 tangerines", for something that fits the ball right now
  function newOrder(): void {
    const around = world.radius * 70;
    const choices = CITY_PROPS.flatMap((p, prop) => {
      if (p.size > world.radius * 2.4 || p.size < world.radius * 0.9) return [];
      const near = world.items[prop]!.filter((it) => it.alive && Math.hypot(it.x - world.x, it.z - world.z) < around).length;
      const need = Math.min(8, Math.floor(near / 2));
      return need >= 2 ? [{ prop, got: 0, need }] : [];
    });
    const fresh = choices.filter((c) => c.prop !== order.prop);
    const list = fresh.length ? fresh : choices;
    order = list[Math.floor(Math.random() * list.length)] ?? { prop: 0, got: 0, need: 0 };
    ui.setOrder(order.prop, order.got, order.need);
  }

  function fillOrder(prop: number): void {
    if (prop !== order.prop || !order.need) return;
    order.got++;
    if (order.got >= order.need) {
      orders++;
      world.radius *= ORDER_BONUS;
      sound.cheer(true);
      ui.toast("주문 완료! 공이 커졌습니다", CITY_PROPS[prop]!.id, true);
      newOrder();
    } else ui.setOrder(order.prop, order.got, order.need);
  }

  function collect(p: Pickup): void {
    const { id, name, size } = CITY_PROPS[p.prop]!;
    const first = view.taken(p.prop) === 0;
    view.attach(p);
    if (mode !== "play") return;
    count++;
    const item = world.items[p.prop]![p.index]!;
    if (item.id !== undefined) online?.took(item.id);
    if (id === "ufo") {
      ufo = true;
      ui.toast("하나뿐인 UFO를 굴렸습니다!", id, true);
    }
    const share = Math.min(1, size / (world.radius * 2));
    sound.pickup(id, share, first);
    if (share > 0.8) navigator.vibrate?.(12);
    if (first && count > 1) ui.toast(save.album[id] ? `${name}!` : `${name} 첫 발견!`, id);
    // Skip the sparkle for crumbs.
    if (share > 0.5) effects.play("pickup", view.pointAt(p.dir), size * view.zoom * 1.6);
    fillOrder(p.prop);
  }

  /** Cheers when my title or the title of everybody goes up. */
  function checkLevels(): void {
    const now = levelOf(world.radius * 2);
    if (now > level) {
      level = now;
      ui.levelUp(now);
      sound.cheer(true);
      navigator.vibrate?.([30, 40, 30]);
      effects.play("pickup", view.pointAt([0, 0, 0]), world.radius * view.zoom * 5);
    }
    const team = teamLevelOf(world.cleared);
    if (team > teamLevel) {
      teamLevel = team;
      ui.toast(`${online ? "다 같이" : "도시"} ${formatShare(world.cleared)} 굴림: "${teamTitleOf(world.cleared)}"`, undefined, true);
    }
  }

  // ---- Buttons
  function act(action: Action, value?: string): void {
    sound.click();
    switch (action) {
      case "solo":
      case "restart":
        begin();
        break;
      case "online":
        join(value === "new" ? String(1000 + Math.floor(Math.random() * 9000)) : (value ?? ""));
        break;
      case "friends":
        ui.showFriends();
        break;
      case "album":
        ui.showAlbum();
        break;
      case "sound":
        sound.on = save.sound = !save.sound;
        store();
        ui.showSound();
        break;
      case "pause":
        if (!online && mode === "play") mode = "pause";
        ui.showPause(online !== null);
        break;
      case "resume":
        if (mode === "pause") mode = "play";
        ui.closeSheet();
        break;
      case "menu":
        // From the album or the friends' note the demo just goes on.
        if (mode === "menu" && !online) ui.showMenu();
        else showMenu();
        break;
      case "share":
        share(ui.shareText(world.radius * 2, rolled()), location.origin);
        break;
      case "invite":
        share(`GrowRoll에서 같이 굴려요! 방 번호 ${code}`, `${location.origin}/?room=${code}`);
        break;
    }
  }

  function share(text: string, url: string): void {
    const copy = () =>
      navigator.clipboard.writeText(`${text}\n${url}`).then(
        () => ui.toast("복사했습니다. 붙여 넣어 보내세요"),
        () => ui.toast(url),
      );
    if (navigator.share && matchMedia("(pointer: coarse)").matches) navigator.share({ text, url }).catch(() => {});
    else if (navigator.clipboard) void copy();
    else ui.toast(url);
  }

  window.addEventListener("keydown", (e) => {
    if (e.code !== "Escape" || e.repeat) return;
    if (mode === "play") act("pause");
    else if (mode === "pause") act("resume");
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "play" && !online) act("pause");
  });

  // ---- Frame
  /** The beetle strolls around behind the menu. */
  function demoMove(dt: number): { x: number; z: number } {
    demoThink -= dt;
    if (demoThink <= 0) {
      demoThink = 0.35;
      const blocked = (a: number) =>
        [3, 7, 12].some((s) => world.covers(world.x + Math.sin(a) * world.radius * s, 0, world.z + Math.cos(a) * world.radius * s, world.radius));
      const turns = [0.12, -0.5, 0.5, -1, 1, -1.6, 1.6, 2.4, 3.1];
      demoYaw += turns.find((t) => !blocked(demoYaw + t)) ?? 2;
      if (world.radius > 1.2 || Math.hypot(world.x, world.z) > 7) demo();
    }
    const diff = Math.atan2(Math.sin(demoYaw - input.yaw), Math.cos(demoYaw - input.yaw));
    input.yaw += diff * (1 - Math.exp(-dt * 0.9));
    return { x: Math.sin(demoYaw) * 0.45, z: Math.cos(demoYaw) * 0.45 };
  }

  let last = performance.now();
  function frame(now: number): void {
    const frameMs = now - last;
    const dt = Math.min(frameMs / 1000, 0.05);
    last = now;

    // The online clock keeps running in slow or hidden pages.
    const tick = online ? frameMs / 1000 : dt;
    if (mode === "play" || (mode === "result" && online)) {
      const before = Math.ceil(left);
      left = Math.max(0, left - tick);
      if (mode === "result") ui.setWait(left);
      else {
        ui.setTime(left);
        if (Math.ceil(left) < before && left < 10 && left > 0) sound.tick();
        // Alone, rolling up the whole city ends the round too (online the server says so).
        if ((left === 0 || world.cleared >= 1) && !online) finish([]);
      }
    }

    let dir = { x: 0, z: 0 };
    if (mode === "play") dir = computeMoveDir({ move: input.move, yaw: input.yaw });
    else if (mode === "menu") dir = demoMove(dt);
    else if (mode === "result") input.yaw += dt * 0.25;
    if (mode === "play" || mode === "menu") {
      for (const p of world.step(dt, dir.x, dir.z)) collect(p);
      quiet -= dt;
      if (mode === "play" && world.impact > 0.5 && quiet <= 0) {
        quiet = 0.4;
        sound.thud(world.impact);
      }
      if (world.unstuck) {
        world.unstuck = false;
        if (mode === "play") {
          sound.click();
          ui.toast("끼어서 빈자리로 옮겼습니다");
        }
      }
      if (mode === "play" && CITY_PROPS[order.prop]!.size < world.radius * 0.6) newOrder();
    }

    online?.update(dt, mode === "play", { score: count, orders, gain, ufo });
    const playing = mode === "play" || mode === "pause";
    view.update(dt, input.yaw, mode === "result" ? 1 : 1 - left / ROUND_DURATION, playing ? input.pitch : 0);
    beetle.update(dt, view.at, world.radius * view.zoom, 2);
    beetle.visible = view.ball.visible;
    effects.update(dt);
    sound.playing = mode === "play";
    sound.update((id) => view.taken(CITY_PROPS.findIndex((p) => p.id === id)) > 0);
    view.render(frameMs);

    if (mode === "play") {
      ui.setSize(world.radius * 2);
      ui.setTeam(world.cleared);
      checkLevels();
      rankIn -= dt;
      if (online && rankIn <= 0) {
        rankIn = 0.3;
        ui.setRanking(online.ranking().slice(0, 5));
      }
    }
    requestAnimationFrame(frame);
  }

  showMenu();
  document.getElementById("loading")?.remove();
  // A friend's link leads straight into their room.
  const room = new URLSearchParams(location.search).get("room");
  if (room && /^\d{4}$/.test(room)) {
    history.replaceState(null, "", location.pathname);
    join(room);
  }
  requestAnimationFrame(frame);
}
