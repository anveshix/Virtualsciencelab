/**
 * The ions a student may name in a salt analysis, and the standard tests that show each of them — the evidence the bench gives back once an attempt has been made. Shared by every lab
 * on this bench; a lab that has a test of its own (XII-CHE-K01's oxalate) spreads these and replaces the entry.
 *
 * The tests are groups: each group is done on a FRESH portion of the solution, reagent after reagent — [reagent, drops, { gas, fizz, T, wait }]. What each shows is not written here:
 * modelEvidence() runs them through the same solver the bench uses. `gas` adds what the nose and litmus make of the tube; `fizz` says there was no effervescence when there was none;
 * `T` is the temperature (°C) the tube is at for that step, and `wait` the seconds it stands there before it is looked at (a slow reaction, in the solver's own time).
 */
export const CATIONS = { cu2: 'Cu²⁺', fe3: 'Fe³⁺', zn2: 'Zn²⁺', ca2: 'Ca²⁺', pb2: 'Pb²⁺', nh4: 'NH₄⁺', ba2: 'Ba²⁺', al3: 'Al³⁺' };
export const ANIONS = { so4: 'SO₄²⁻', cl: 'Cl⁻', co3: 'CO₃²⁻', no3: 'NO₃⁻', ox: 'C₂O₄²⁻' };

export const CATION_TESTS = {
  cu2: [[['naoh', 8], ['naoh', 60]], [['nh4oh', 10], ['nh4ohc', 20]], [['k4fec', 5]]],
  fe3: [[['naoh', 12], ['naoh', 60]], [['kscn', 3]], [['k4fec', 3]]],
  zn2: [[['naoh', 8], ['naohc', 30]], [['nh4oh', 10], ['nh4ohc', 20]], [['k4fec', 5]]],
  ca2: [[['naoh', 8]], [['nh4oh', 40]], [['nh4ox', 10]], [['h2so4', 10]]],
  pb2: [[['hcl', 10]], [['naoh', 8], ['naohc', 20]], [['k2cro4', 5]], [['h2so4', 10]]],
  nh4: [[['naoh', 10, { gas: true }]]],
  ba2: [[['k2cro4', 5]], [['h2so4', 10]], [['nh4ox', 10]]],
  al3: [[['naoh', 8], ['naoh', 60]], [['nh4oh', 10], ['nh4ohc', 20]]],
};
export const ANION_TESTS = {
  so4: [[['bacl2', 10], ['hcl', 20]]],
  cl: [[['agno3', 10], ['hno3', 10], ['nh4oh', 40]]],
  co3: [[['sample', 1], ['hcl', 20, { gas: true }]], [['bacl2', 10], ['hcl', 20]]],
  no3: [[['feso4', 20], ['h2so4c', 10]]],
  ox: [[['cacl2', 10], ['hcl', 20]]],
};
