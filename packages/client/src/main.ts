import { startCity } from "./city.js";

try {
  startCity();
} catch (err) {
  console.error(err);
  const pre = document.createElement("pre");
  pre.style.cssText = "color:#c62828;padding:24px;white-space:pre-wrap";
  pre.textContent = `게임을 시작하지 못했습니다.\n${err}`;
  document.body.replaceChildren(pre);
}
