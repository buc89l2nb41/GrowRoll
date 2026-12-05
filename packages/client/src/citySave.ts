/** What the city remembers between visits. Storage can be blocked; the game works without it. */
const KEY = "growroll.city";

export interface CitySave {
  name: string;
  /** Largest ball so far, diameter in meters. */
  best: number;
  rounds: number;
  sound: boolean;
  /** How many of each thing were ever rolled up. */
  album: Record<string, number>;
}

const fresh: CitySave = { name: "", best: 0, rounds: 0, sound: true, album: {} };

function load(): CitySave {
  try {
    return { ...fresh, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return { ...fresh };
  }
}

export const save: CitySave = load();

export function store(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* ignore */
  }
}
