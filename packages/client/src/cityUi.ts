import "./city.css";
import { formatShare, teamTitleOf, type Award } from "./cityAwards.js";
import { CITY_PROPS } from "./cityWorld.js";
import { save, store } from "./citySave.js";

/** Menu, game screen, receipt and album of the city. Looks in city.css. */

export function formatSize(meters: number): string {
  return meters < 1 ? `${(meters * 100).toFixed(1)}cm` : `${meters.toFixed(1)}m`;
}

/** What the neighborhood calls you, by the ball's diameter. */
const TITLES: [number, string][] = [
  [0.3, "병뚜껑 수집가"],
  [1, "골목 청소부"],
  [3, "골목대장"],
  [8, "교통 마비범"],
  [20, "건물주"],
  [45, "도시 계획가"],
  [Infinity, "새로운 행성"],
];
const titleOf = (diameter: number) => TITLES.find(([max]) => diameter < max)![1];
/** Which of the TITLES the ball has reached, 0 for the first. */
export const levelOf = (diameter: number) => TITLES.findIndex(([max]) => diameter < max);

// The letters are drawn, so the logo looks the same on every device.
const LETTERS = [
  ["M45 12A27 28 0 1 0 49 36H31", 0],
  ["M0 60V25M0 40Q3 24 20 26", 70],
  ["M0 25L10 58L21 33L32 58L42 25", 150],
  ["M0 60V2H17A16 16 0 0 1 17 34H0M15 34L34 60", 222],
  ["M0 60V0", 325],
  ["M0 60V0", 349],
] as const;
const BALLS = [118, 290];
const letters = LETTERS.map(([d, x]) => `<path d="${d}" transform="translate(${x})"/>`).join("");
const balls = (r: number) => BALLS.map((x) => `<circle cx="${x}" cy="41" r="${r}"/>`).join("");
const LOGO = `<svg class="logo" viewBox="-16 -20 382 108" role="img" aria-label="GrowRoll">
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <g stroke="#2b2d35" stroke-width="31" transform="translate(0 6)">${letters}</g>
    <g stroke="#2b2d35" stroke-width="28">${letters}</g>
    <g stroke="#fff4dc" stroke-width="15">${letters}</g>
  </g>
  <g fill="#2b2d35"><g transform="translate(0 6)">${balls(28)}</g>${balls(27)}</g>
  <g fill="#9a6238">${balls(20)}</g>
  <g fill="#7b4a27">${BALLS.map((x) => `<path d="M${x - 17} 51a20 20 0 0 0 36-6a24 24 0 0 1-36 6"/>`).join("")}</g>
  <g stroke="#2b2d35" stroke-width="2.5">
    <circle cx="109" cy="33" r="6.5" fill="#f2b632"/><rect x="119" y="39" width="12" height="9" rx="2" fill="#e5483d" transform="rotate(20 125 43)"/>
    <path d="M277 34l11-5l3 9l-10 4z" fill="#3f8fd6"/><circle cx="299" cy="46" r="6" fill="#58b45a"/><circle cx="286" cy="52" r="4" fill="#ff7aa8"/>
  </g>
</svg>`;

export type Action = "solo" | "online" | "friends" | "album" | "sound" | "pause" | "resume" | "restart" | "menu" | "share" | "invite";

export interface RoundReport {
  diameter: number;
  count: number;
  orders: number;
  /** [thing, how many], biggest first. */
  items: [number, number][];
  isBest: boolean;
  ranking: { name: string; radius: number; me: boolean }[];
  online: boolean;
  /** Share of the city rolled up by everybody, 0 to 1. */
  cleared: number;
  /** Prizes; empty when alone. */
  awards: Award[];
}

const html = `
<div id="rivals"></div>
<div id="play" hidden>
  <div class="left">
    <div class="paper size"><b id="c-size"></b><div class="next"><img id="c-next-icon" alt=""><div><span id="c-next"></span><div class="bar"><i id="c-bar"></i></div></div></div></div>
    <div class="paper order" id="c-order"><small>주문</small><img id="c-order-icon" alt=""><span id="c-order-text"></span></div>
    <div class="paper team"><span><i id="c-team-who">다 같이 </i>굴린 도시 <b id="c-team"></b></span><div class="bar"><i id="c-team-bar"></i></div></div>
  </div>
  <div id="c-time" class="paper"></div>
  <div class="right">
    <button class="round" data-do="pause" aria-label="메뉴">☰</button>
    <button class="chip" data-do="invite" id="c-invite" hidden></button>
    <ol class="paper" id="c-rank" hidden></ol>
  </div>
  <div id="c-toasts" aria-live="polite"></div>
  <div id="c-level" aria-live="polite" hidden><small>칭호가 올랐습니다</small><b></b><span></span></div>
</div>
<section id="menu">
  <div class="awning"></div>
  <div class="inner">
    <div class="brand">${LOGO}<p class="tagline">쇠똥구리, 도시를 굴리다</p></div>
    <nav>
      <label class="name">이름 <input id="c-name" maxlength="10" placeholder="쇠똥구리" autocomplete="off" spellcheck="false"></label>
      <button class="board red" data-do="solo"><img data-icon="soccer" alt=""><span>혼자 굴리기<small id="c-best"></small></span></button>
      <button class="board blue" data-do="online"><img data-icon="bus" alt=""><span>같이 굴리기<small>모르는 사람들과 한 도시에서</small></span></button>
      <div class="pair">
        <button class="board green" data-do="friends"><img data-icon="duck" alt=""><span>친구 방</span></button>
        <button class="board yellow" data-do="album"><img data-icon="ramen" alt=""><span>도감</span></button>
      </div>
      <div class="small"><button class="link" data-do="sound" id="c-sound"></button></div>
    </nav>
  </div>
</section>
<section id="sheet" hidden><div class="paper card" role="dialog" aria-modal="true"></div></section>`;

export class CityUi {
  private root = document.createElement("div");
  private act: (a: Action, value?: string) => void;
  private lastText = new Map<HTMLElement, string>();
  private sheet: HTMLElement;
  private card: HTMLElement;
  private levelTimer = 0;

  constructor(
    private icon: (id: string) => string,
    act: (a: Action, value?: string) => void,
  ) {
    this.act = act;
    this.root.id = "city";
    this.root.innerHTML = html;
    document.body.appendChild(this.root);
    this.sheet = this.el("sheet");
    this.card = this.sheet.firstElementChild as HTMLElement;
    for (const img of this.root.querySelectorAll<HTMLImageElement>("[data-icon]")) img.src = icon(img.dataset.icon!);
    this.root.addEventListener("click", (e) => {
      const button = (e.target as HTMLElement).closest<HTMLElement>("[data-do]");
      if (!button) return;
      button.blur();
      this.act(button.dataset.do as Action, button.dataset.value);
    });
    const name = this.el("c-name") as HTMLInputElement;
    name.value = save.name;
    name.addEventListener("input", () => {
      save.name = name.value.trim();
      store();
    });
    this.showSound();
  }

  private el(id: string): HTMLElement {
    return this.root.querySelector<HTMLElement>(`#${id}`)!;
  }

  /** Touches the page only when the text changed. */
  private text(id: string, value: string): void {
    const el = this.el(id);
    if (this.lastText.get(el) === value) return;
    this.lastText.set(el, value);
    el.textContent = value;
  }

  private picture(id: string, prop: string): void {
    const url = this.icon(prop);
    const img = this.el(id) as HTMLImageElement;
    if (img.src !== url) img.src = url;
  }

  showSound(): void {
    this.el("c-sound").textContent = save.sound ? "소리 켜짐" : "소리 꺼짐";
  }

  showMenu(): void {
    this.closeSheet();
    this.el("menu").hidden = false;
    this.el("play").hidden = true;
    this.el("c-best").textContent = save.best ? `최고 기록 ${formatSize(save.best)} · ${titleOf(save.best)}` : "3분 안에 동전부터 빌딩까지";
  }

  showPlay(invite: string, together = true): void {
    this.closeSheet();
    this.el("c-team-who").hidden = !together;
    this.el("menu").hidden = true;
    this.el("play").hidden = false;
    this.el("c-invite").hidden = !invite;
    this.el("c-invite").textContent = invite && `방 ${invite} 초대하기`;
    this.el("c-toasts").replaceChildren();
    this.el("c-level").hidden = true;
  }

  /** Big banner in the middle when the ball reaches the next of the TITLES. */
  levelUp(level: number): void {
    const banner = this.el("c-level");
    banner.querySelector("b")!.textContent = `"${TITLES[level]![1]}"`;
    banner.querySelector("span")!.textContent = `공 지름 ${formatSize(TITLES[level - 1]![0])} 돌파`;
    banner.hidden = false;
    // Start the animation again even if the last banner is still up.
    banner.classList.remove("show");
    void banner.offsetWidth;
    banner.classList.add("show");
    clearTimeout(this.levelTimer);
    this.levelTimer = window.setTimeout(() => (banner.hidden = true), 2600);
    const size = this.el("c-size").parentElement!;
    size.classList.remove("flash");
    void size.offsetWidth;
    size.classList.add("flash");
  }

  setTime(seconds: number): void {
    const s = Math.ceil(seconds);
    this.text("c-time", `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);
    this.el("c-time").classList.toggle("hurry", s <= 10);
  }

  setSize(diameter: number): void {
    this.text("c-size", formatSize(diameter));
    const i = CITY_PROPS.findIndex((p) => p.size > diameter);
    const next = CITY_PROPS[i];
    this.text("c-next", next ? `${next.name} ${formatSize(next.size)}` : "이제 다 붙습니다!");
    this.picture("c-next-icon", (next ?? CITY_PROPS.at(-1)!).id);
    const from = CITY_PROPS[i - 1]?.size ?? 0;
    const share = next ? (diameter - from) / (next.size - from) : 1;
    this.el("c-bar").style.transform = `scaleX(${Math.round(share * 50) / 50})`;
  }

  /** Share of the city everybody rolled up, 0 to 1. */
  setTeam(cleared: number): void {
    this.text("c-team", formatShare(cleared));
    this.el("c-team-bar").style.transform = `scaleX(${Math.round(cleared * 100) / 100})`;
  }

  setOrder(prop: number, got: number, need: number): void {
    this.el("c-order").hidden = !need;
    const p = CITY_PROPS[prop]!;
    this.picture("c-order-icon", p.id);
    this.text("c-order-text", `${p.name} ${got}/${need}`);
  }

  setRanking(rows: { name: string; radius: number; me: boolean }[] | null): void {
    const list = this.el("c-rank");
    list.hidden = !rows;
    if (rows) list.replaceChildren(...this.rankRows(rows));
  }

  private rankRows(rows: { name: string; radius: number; me: boolean }[]): HTMLElement[] {
    return rows.map((r) => {
      const li = document.createElement("li");
      li.classList.toggle("me", r.me);
      const name = document.createElement("span");
      name.textContent = r.name;
      const size = document.createElement("b");
      size.textContent = formatSize(r.radius * 2);
      li.append(name, size);
      return li;
    });
  }

  toast(text: string, prop?: string, big = false): void {
    const box = document.createElement("div");
    box.className = big ? "toast big" : "toast";
    if (prop) {
      const img = document.createElement("img");
      img.src = this.icon(prop);
      img.alt = "";
      box.append(img);
    }
    box.append(text);
    const list = this.el("c-toasts");
    list.prepend(box);
    while (list.children.length > 3) list.lastElementChild!.remove();
    setTimeout(() => box.remove(), big ? 2200 : 1500);
  }

  closeSheet(): void {
    this.sheet.hidden = true;
  }

  private open(content: string, look = ""): void {
    this.card.className = `paper card ${look}`;
    this.card.innerHTML = content;
    this.card.scrollTop = 0;
    this.sheet.hidden = false;
    this.card.querySelector<HTMLElement>("[data-first]")?.focus({ preventScroll: true });
  }

  showPause(online: boolean): void {
    this.open(`<h2>${online ? "메뉴" : "잠깐 멈춤"}</h2>
      ${online ? "<p>다른 사람들은 계속 굴리고 있습니다.</p>" : ""}
      <button class="board red" data-do="resume" data-first><span>계속 굴리기</span></button>
      ${online ? "" : `<button class="board yellow" data-do="restart"><span>처음부터 다시</span></button>`}
      <button class="board blue" data-do="menu"><span>그만하고 나가기</span></button>
      <p class="keys">이동 WASD · 방향키 · 조이스틱<br>둘러보기 화면 끌기</p>`);
  }

  showFriends(): void {
    this.open(`<h2>친구 방</h2><p>방을 만들고 번호를 알려 주면 친구가 들어옵니다. 한 방에 8명까지 됩니다.</p>
      <button class="board green" data-do="online" data-value="new"><span>새 방 만들기</span></button>
      <form><label>방 번호 <input id="c-code" maxlength="4" inputmode="numeric" pattern="[0-9]{4}" placeholder="1234" required autocomplete="off"></label><button class="board blue"><span>들어가기</span></button></form>
      <button class="link" data-do="menu">돌아가기</button>`);
    this.card.querySelector("form")!.addEventListener("submit", (e) => {
      e.preventDefault();
      this.act("online", (this.el("c-code") as HTMLInputElement).value);
    });
  }

  showMessage(title: string, text: string, button = "메뉴로"): void {
    this.open(`<h2></h2><p></p><button class="board red" data-do="menu" data-first><span>${button}</span></button>`);
    this.card.querySelector("h2")!.textContent = title;
    this.card.querySelector("p")!.textContent = text;
  }

  showAlbum(): void {
    const found = CITY_PROPS.filter((p) => save.album[p.id]).length;
    this.open(
      `<h2>도감 <small>${found} / ${CITY_PROPS.length}</small></h2><div class="album">${CITY_PROPS.map((p) => {
        const n = save.album[p.id] ?? 0;
        return `<figure class="${n ? "" : "unknown"}"><img src="${this.icon(p.id)}" alt=""><figcaption>${n ? p.name : "???"}<small>${n ? `${n.toLocaleString()}${p.unit}` : formatSize(p.size)}</small></figcaption></figure>`;
      }).join("")}</div><button class="board red" data-do="menu" data-first><span>닫기</span></button>`,
      "wide",
    );
  }

  showReceipt(r: RoundReport): void {
    const rows = r.items
      .slice(0, 7)
      .map(([i, n]) => `<li><img src="${this.icon(CITY_PROPS[i]!.id)}" alt=""><span>${CITY_PROPS[i]!.name}</span><b>${n}${CITY_PROPS[i]!.unit}</b></li>`)
      .join("");
    const more = r.items.length - 7;
    const together = r.ranking.length > 1;
    const awards = r.awards
      .map((a) => `<li class="${a.me ? "me" : ""}"><em>${a.title}</em><span></span><small>${a.detail}</small></li>`)
      .join("");
    this.open(
      `<h2>영수증</h2><p class="shop">행복슈퍼 앞 골목에서 시작</p>
      <div class="team">${together ? "다 같이" : "혼자서"} 도시 ${formatShare(r.cleared)} 굴림<b>"${teamTitleOf(r.cleared)}"</b></div>
      ${awards ? `<ul class="awards">${awards}</ul>` : ""}
      <ul>${rows}</ul>${more > 0 ? `<p>그 밖에 ${more}종</p>` : ""}
      <div class="total"><span>${r.count.toLocaleString()}개 · 주문 ${r.orders}건</span><b>${formatSize(r.diameter)}</b></div>
      <p class="title">"${titleOf(r.diameter)}"</p>
      <p>${r.isBest ? `<mark>새 최고 기록!</mark>` : `최고 기록 ${formatSize(save.best)}`}</p>
      ${r.ranking.length > 1 ? `<ol></ol>` : ""}
      ${r.online ? `<p id="c-wait"></p>` : `<button class="board red" data-do="restart" data-first><span>한 판 더</span></button>`}
      <div class="pair"><button class="board yellow" data-do="share"><span>자랑하기</span></button><button class="board blue" data-do="menu"><span>메뉴로</span></button></div>`,
      "receipt",
    );
    this.card.querySelector("ol")?.append(...this.rankRows(r.ranking));
    // Names are typed by players: set as text, never as HTML.
    this.card.querySelectorAll(".awards span").forEach((el, i) => (el.textContent = r.awards[i]!.name));
  }

  /** Countdown to the next online round. */
  setWait(seconds: number): void {
    const el = this.card.querySelector("#c-wait");
    if (el) el.textContent = `다음 판까지 ${Math.ceil(seconds)}초`;
  }

  shareText(diameter: number, items: [number, number][]): string {
    const best = items.slice(0, 3).map(([i, n]) => `${CITY_PROPS[i]!.name} ${n}${CITY_PROPS[i]!.unit}`);
    return `쇠똥구리로 ${formatSize(diameter)}까지 굴렸습니다! (${titleOf(diameter)})\n${best.join(", ")}\n#GrowRoll`;
  }
}
