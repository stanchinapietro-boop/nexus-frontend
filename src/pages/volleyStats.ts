import type {skills} from "./VolleyMetrics";

export const roles = {
  setter: "Palleggiatore", opposite: "Opposto", middle: "Centrale",
  outside: "Schiacciatore", libero: "Libero", other: "Altro",
};
export const outcomes = {
  success: "Riuscita", point: "Punto", perfect: "Perfetta", neutral: "Neutra",
  error: "Errore", blocked: "Murato",
};
export const rallies = {
  receive_win: "In ricezione · vinto", receive_loss: "In ricezione · perso",
  serve_win: "Al servizio · vinto", serve_loss: "Al servizio · perso",
};
export type Position = { x: number; y: number };
export type VolleyAction = Position & {
  id: string;
  skill: keyof typeof skills;
  outcome: keyof typeof outcomes;
  player_role: keyof typeof roles;
  set_number: number | null;
  rotation: number | null;
  speed_kmh: number | null;
  rally: keyof typeof rallies | null;
};

export function positionLabel({x, y}: Position) {
  const local = x < 100;
  const depth = local ? x : 199-x;
  const lane = Math.floor((local ? y : 99-y)*3/100);
  const number = (depth < 67 ? [5,6,1] : [4,3,2])[lane];
  return (local ? "Noi" : "Avversari") + " · zona " + number;
}

export function positive(action: VolleyAction) {
  return ["success", "point", "perfect"].includes(action.outcome);
}

export function skillStats(actions: VolleyAction[], skill: VolleyAction["skill"]) {
  const rows = actions.filter(row => row.skill === skill);
  const count = (outcome: VolleyAction["outcome"]) => rows.filter(row => row.outcome === outcome).length;
  return { attempts: rows.length, successful: rows.filter(positive).length, points: count("point"),
    errors: count("error"), blocked: count("blocked"), perfect: count("perfect") };
}

export function scores(actions: VolleyAction[]) {
  const count = (rally: VolleyAction["rally"]) => actions.filter(a => a.rally === rally).length;
  const sideOut = count("receive_win"), breakPoint = count("serve_win");
  const receiveLoss = count("receive_loss"), serveLoss = count("serve_loss");
  return { sideOut, breakPoint, receptions:sideOut+receiveLoss, serves:breakPoint+serveLoss,
    won:sideOut+breakPoint, lost:receiveLoss+serveLoss };
}

export function heatmap(actions: VolleyAction[]) {
  const cells = Array<number>(200).fill(0);
  for (const row of actions) {
    cells[Math.floor(row.x/10) + 20*Math.floor(row.y/10)]++;
  }
  return cells;
}
