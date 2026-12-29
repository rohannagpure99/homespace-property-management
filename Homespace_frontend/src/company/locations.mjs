export const missingState = "__missing__";
const clean = value => String(value ?? "").trim().replace(/\s+/g, " ");
const key = value => clean(value).toLowerCase() || missingState;
const listingState = row => clean(row.region) || clean(row.legacy?.state);

export function locations(branches, rows, propertyPage, hideDemo, selection) {
  const offices = new Map(branches.map(b => [b.id, clean(b.state)]));
  const coverage = new Map(branches.map(b => [b.id, new Map()]));
  const listings = rows.filter(r => r.kind === "Property" && offices.has(r.branch) && !(hideDemo && r.demo));
  for (const row of listings) {
    const state = listingState(row);
    if (state) coverage.get(row.branch).set(key(state), state);
  }

  // Infer a missing office state only when its listings agree.
  for (const [id, states] of coverage) {
    if (!offices.get(id) && states.size === 1) offices.set(id, states.values().next().value);
  }
  const states = new Map();
  const ids = new Map();
  function include(id, state) {
    const code = key(state);
    if (!ids.has(code)) {
      ids.set(code, new Set());
      states.set(code, state);
    }
    ids.get(code).add(id);
  }
  for (const [id, state] of offices) {
    if (!propertyPage || state || !coverage.get(id).size) include(id, state);
  }
  const address = row => listingState(row) || offices.get(row.branch);
  if (propertyPage) for (const row of listings) include(row.branch, address(row));
  const region = states.has(selection) ? selection : "";
  const choices = region ? branches.filter(b => ids.get(region).has(b.id)) : branches;
  const matchesState = row => !propertyPage || !region || row.kind !== "Property" || key(address(row)) === region;
  return {states, region, choices, matchesState, offices};
}
