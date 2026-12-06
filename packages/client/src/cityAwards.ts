import type { RoundResult } from "@growroll/shared";

/**
 * End of a round: one title for everybody by how much of the city they rolled up together,
 * and prizes for different things so that being the biggest is not the only goal.
 * One player may win them all.
 */

/** [below this share of the city, title]. Three good players clear about 9/10 of it, one average player about a fifth. */
const TEAM_TITLES: [number, string][] = [
  [0.05, "동네 산책"],
  [0.2, "골목 청소반"],
  [0.4, "동네 철거반"],
  [0.65, "도시 정리반"],
  [0.9, "도시 삼키기"],
  [1, "도시를 통째로"],
  [Infinity, "도시가 사라졌다"],
];

export const teamTitleOf = (cleared: number): string => TEAM_TITLES.find(([max]) => cleared < max)![1];
/** Which of the TEAM_TITLES, 0 for the first. */
export const teamLevelOf = (cleared: number): number => TEAM_TITLES.findIndex(([max]) => cleared < max);

/** 12.3% under 10%, else 45%. */
export const formatShare = (cleared: number): string => {
  const p = cleared * 100;
  return p < 10 ? `${p.toFixed(1)}%` : `${Math.floor(p)}%`;
};

export interface Award {
  title: string;
  name: string;
  /** What they did, short. */
  detail: string;
  me: boolean;
}

/** Best by `score`, earlier in the list on a tie (the list is biggest first). Nobody if the best is 0. */
function best(results: RoundResult[], score: (r: RoundResult) => number): RoundResult | null {
  let top: RoundResult | null = null;
  for (const r of results) if (score(r) > 0 && (!top || score(r) > score(top))) top = r;
  return top;
}

const size = (meters: number) => (meters < 1 ? `${(meters * 100).toFixed(1)}cm` : `${meters.toFixed(1)}m`);

/** The prizes of a round with others. `me` is this player's id. */
export function awardsOf(results: RoundResult[], me: string | null): Award[] {
  const out: Award[] = [];
  const add = (title: string, r: RoundResult | null, detail: (r: RoundResult) => string) => {
    if (r) out.push({ title, name: r.name, detail: detail(r), me: r.playerId === me });
  };
  add("가장 큰 공", best(results, (r) => r.radius), (r) => size(r.radius * 2));
  add("UFO 포획", results.find((r) => r.ufo) ?? null, () => "하나뿐인 UFO");
  add("수집왕", best(results, (r) => r.count), (r) => `${r.count.toLocaleString()}개`);
  add("주문왕", best(results, (r) => r.orders), (r) => `주문 ${r.orders}건`);
  // Volume as the width of a ball that big.
  add("훼방꾼", best(results, (r) => r.gain), (r) => `${size(2 * Math.cbrt(r.gain))}만큼 빼앗음`);
  return out;
}
