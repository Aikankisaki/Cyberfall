// The parts of a level you can start at directly (Options, "Start at"). Each is the restart spot where that part begins, so nothing here has to be kept up to date when a course changes.
export function partsOf(L) {
  const out = [], first = f => L.cps.findIndex(f), add = (name, cp) => { if (cp >= 0) out.push({ name, cp }); };
  L.decks.forEach((D, n) => {
    add(`Roof ${n + 1}`, first(c => !c.dir && c.roof === D.n)); const S = L.shafts[n], G = L.gaps[n]; if (!S) return; const inside = c => c.dir && c.f > S.edge && c.f < S.f1 + S.mouth && c.y < S.top && c.y > S.floor;
    S.parts.forEach((P, k) => add(`Dive ${n + 1}${S.parts.length > 1 ? [', wide half', ', narrow half'][k] : ''}`, first(c => inside(c) && c.y < (k ? P.top : S.top)))); if (G) add(`Glide ${n + 1}`, L.cps.findLastIndex(inside));
  });
  return out;
}
