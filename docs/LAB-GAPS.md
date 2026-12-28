# Lab gap analysis and build plan

100 CBSE experiments exist in the 2D root app (every one runs, every one completes end to end: `audit:journey` 100/100, `audit:liveness` 100 labs / 0 dead).
`webgl-labs/` holds the physics-driven 3D benches. **35 of 100 are built there; 65 are not.**

## The bar ("10/10"), checked per lab

| # | Gate | How it is checked |
|---|---|---|
| 1 | The governing law is **solved every frame** (ODE/algebra/geometry), never looked up | `engine/*.js` pure; `verify.mjs` holds the integrator to closed forms |
| 2 | **Freedom to fail**: each mistake on the sheet is possible, has a physical consequence and is flagged in the notebook | student-robot + "each mistake on purpose" checks in `verify.mjs` |
| 3 | Instruments are **read from the picture** (scale, vernier, meniscus, pointer), not from a number box | `probe.mjs` reads the SVG/canvas geometry, never the store |
| 4 | Readings carry **honest noise and systematic error** (tolerances, parallax, drift, hysteresis, wear) | seeded, deterministic; same actions → same notebook |
| 5 | Observation table, graph and analysis are built **from what the student recorded**; true values only after `reveal` | `analyse(log)`; reveal gated |
| 6 | Every control visibly does something; no placeholders | generic probe sweeps every `[data-control]` |
| 7 | Passes `npm test` (lint + every verify) and `node tools/probe-lab.mjs <code>` | CI-equivalent |

## Built (32) — all pass gates 1–7

XI Chemistry (16): B01–B03, C01–C04, D01–D02, E01–E05, F01–F02 · XI Physics (5): A01–A05 · XII Chemistry (5): A01, F01 (Mohr's salt; `shared/prep/`: a double-salt crystalliser that solves the ion product every step with nucleation and growth integrated in time, a dish on a boiling bath that loses water by Raoult's law, the glass-rod test, cooling regimes that set the crystal size, cake moisture and wash displacement, and every way a preparation loses its yield: no acid, unequimolar salts, lifted early, boiled dry, filtered warm, washed in water, weighed wet, over-dried), F02 (potassium tris(oxalato)ferrate(III): a three-solid weighing, then a reaction beaker on a thermostatted hot plate whose contents are SOLVED, not scripted — `ferrisol.js` speciates Fe(II)/Fe(III)/oxalate/H⁺/K⁺ with Davies activities (checked against the general solver in `verify.mjs`), the yellow ferrous oxalate and brown Fe(OH)₃ are phases in equilibrium, peroxide oxidises and decomposes (iron(III)-catalysed, so hot peroxide froths over and burns the oxalate), the gel dissolves at a rate, an unwashed precipitate carries sulphate into the dish; then the dish on the bath with the glass-rod test, the cooling regimes, the ferrioxalate's photoreduction under window light, ethanol and water washes, cake drying and the ledger that accounts for every milligram), J01 (KMnO₄ against oxalic acid: `shared/permanganate/`, the hot flask on a plate with a thermometer, autocatalysis by the Mn²⁺ the reaction makes, a burette of dark liquid read at its upper rim through a lens with parallax, Beer–Lambert colour of the flask, and every way the end point goes wrong: cold, too hot, no acid, HCl, HNO₃, air in the tip, mixed readings), J02 (KMnO₄ against Mohr's salt: the same kit, cold and instant, a yellow flask for the tinge to stand on, chloride from HCl and air oxidation of Fe²⁺ when warmed) · XII Physics (6): A01 (resistivity of a wire; `shared/circuit/`: a modified-nodal-analysis solver with complex phasors and Newton for diodes, parts with hidden errors — an eliminator with an internal resistance and a fuse that heats, a plug key, a rheostat with a rating, two-range moving-coil meters with their own resistance, zero error, scale error, second-order damped needles with stops, stiction, parallax, burn-out and bent-needle rules — and a wire that warms toward its own steady state with radiation. The student wires it lead by lead, by clicking binding posts on the bench; the bench is a machine, `dead ⇄ live → tripped`. A01 adds a screw gauge with a zero error, backlash, a ratchet, a wire that is not round or uniform, and the board's scale read with parallax; ρ comes from the student's own notebook alone, and each omission shows in it), B01 (concave mirror; the optics kit: exact meridional ray tracing, spherical aberration, depth of focus, parallax, index errors), B02 (convex mirror by the auxiliary-lens method; `shared/lensbench/`: a sequential tracer through real spheres), B03 (convex lens u–v; `createOpticalBench` now takes an optical element, so one store, one set of panels and one notebook serve the mirror and the lens: the u–v curve with its 45° line, the 1/u–1/v graph, the stop's trade of aberration against brightness), B04 (concave lens by the virtual-object method: `createConcaveLensBench` on the same tracer, two real lenses in line, I₁ noted with the convex lens alone, the concave lens put between it and I₁ so that the light arriving is converging; u and v from the student's own marks with the one needle correction, f = uv/(u − v) negative, power in dioptre; the final image exists only while u < |f|, and the narrowed beam hides the pin), B08 (refractive index of a liquid with a concave mirror: `shared/needlestand/`, a horizontal needle over a mirror lying face up, the light traced through the free surface of the liquid, off the sphere and back up; R and R′ are differences of the stand's scale at the student's own coincidences, the pole reading cancels the scale's zero error, and a film that does not cover the mirror, a deep layer, a stand off the middle and a volatile liquid each move μ and are flagged in the notebook).

## Unbuilt (65), grouped by the kit that unlocks them (highest leverage first)

| Kit (build once) | Labs it unlocks | n |
|---|---|---|
| **Geometric optics** — thin lens / mirror / prism / slab ray model, optical bench, screen sharpness, parallax needle | ~~XII-PHY-B01 concave mirror~~ (built) · ~~B02 convex mirror~~ (built, on `shared/lensbench/`: a generic sequential ray tracer through real spheres and flats) · ~~B03 convex lens u–v~~ (built: the same bench store with `LENS_ELEMENT`) · ~~B04 concave lens~~ (built: `createConcaveLensBench`, two lenses and the virtual object) · ~~B08 concave mirror (µ)~~ (built: `shared/needlestand/`, the needle over a mirror lying face up, light traced through the liquid surface) · B05 prism · B06 slab · B07 liquid lens · ACT-B4 lateral deviation · ACT-B5 single slit · ACT-B6 image on screen · ACT-B7 lens combination | 7 |
| **DC circuits** — `shared/circuit/` (MNA solver, parts, meters, wiring store; built with A01; cell, plug resistance box, centre-zero galvanometer, metre bridge added with A02; decade box, cell shelf, 0–30 galvanometer constants in state, `shared/galv/` added with A04) — still to add: LDR, AC source part, shunt wire board | ~~XII-PHY-A01 resistivity~~ (built: `shared/circuit/wireKit.js` + screw gauge) · ~~A02 metre bridge~~ (built: `shared/bridge/`, null by eye on a centre-zero needle, interchange, protective resistance, scraped wire) · ~~A03 combination laws~~ (built: the same bridge kit, two coils whose arrangement is read from the leads, the notebook compared with R₁ + R₂ and R₁R₂/(R₁ + R₂)) · ~~A04 half-deflection~~ (built: `shared/galv/`, three galvanometers and three cells, decade boxes, R chosen for 22 divisions, the shunt halved on a needle that sticks, the zero error and a bent needle) · A05 galvanometer conversion · A06 AC mains · ACT-A1 inductor · A2 multimeter · A3 household circuit · A4 circuit assembly · A5 potential drop · A6 fault-finding · ACT-B1 components · B2 diode test · B3 LDR · B09 p-n diode | 12 |
| **Preparations & crystallisation** (`shared/prep/`: crystalliser, thermal, isolation — built with F01) | ~~XII-CHE-F01 Mohr's salt~~ (built) · ~~F02 K ferric oxalate~~ (built: `XII-CHE-F02/engine/ferrisol.js` + the prep kit) · G01 acetanilide · G02 dibenzalacetone · G03 p-nitroacetanilide · G04 aniline yellow | 4 |
| ~~**Titration** (KMnO₄ self-indicator)~~ | ~~XII-CHE-J01 · J02~~ (built: `shared/permanganate/`) | 0 |
| **Qualitative** (exists) | XII-CHE-H01 functional groups · I01 biomolecules · K01 salt analysis | 3 |
| **Calorimetry** | XII-CHE-C01 dissolution · C02 neutralisation · C03 acetone–chloroform · XI-PHY-B07 specific heat | 4 |
| **Thermal cooling** | XI-PHY-B06 cooling curve · ACT-B1 wax · ACT-B5 rate of cooling · ACT-B2 bimetal · ACT-B3 liquid expansion · B03 Boyle | 6 |
| **Pendulum / oscillator** | XI-PHY-A07 simple pendulum · A08 mass · ACT-A7 damping · B02 helical spring | 4 |
| **Statics & friction** | XI-PHY-A06 parallelogram · A09 friction · A10 inclined plane · ACT-A2 moments · ACT-A4 rolling friction | 5 |
| **Elasticity** | XI-PHY-B01 Young's modulus · ACT-B6 beam depression | 2 |
| **Fluids** | XI-PHY-B04 surface tension · B05 viscosity · ACT-B4 detergent · ACT-B7 Bernoulli | 4 |
| **Acoustics** | XI-PHY-B08 · B09 sonometer · B10 resonance tube | 3 |
| **Kinetics** | XII-CHE-B01 · B02 iodine clock | 2 |
| **Electro/colloid/chromatography** | XII-CHE-D01 cell · E01 · E02 chromatography · A02 dialysis · A03 emulsions | 5 |
| **Mechanics activities** | XI-PHY-ACT-A1 paper scale · A3 graph plotting · A5 projectile · A6 energy | 4 |

## Build order

1. Optics kit via **XII-PHY-B01**, then B02–B04, B08 as variants of the same bench (each ≈ a third of the first) — done; B07 reuses the needle stand of B08 with a convex lens on a plane mirror.
2. Circuit kit via ~~**XII-PHY-A01**~~ (done), ~~A02~~ and ~~A03~~ (done), ~~A04~~ (done), then A05, ACT-A*, B09.
3. Pendulum kit via **XI-PHY-A07** → A08, ACT-A7, B02.
4. The rest by kit, finishing the chemistry labs that only need existing kits (~~J01/J02, F01, F02~~ done, H01/I01/K01) early because they cost the least.

One lab per commit; `npm test` green and `probe-lab.mjs <code>` green before each push.

## 2D labs to review (animate but barely respond)

XI-PHY-A06, A09, ACT-A4, ACT-B3, XII-PHY-ACT-B7, B07 — they pass `audit:liveness` as "still-but-responsive"; each is superseded by its 3D bench once built.
