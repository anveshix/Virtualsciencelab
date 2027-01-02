/** Catalogue entry for XII-PHY-ACT-A3. Plain data: read by the index, the verifier and the probe runner. */
export default {
  code: 'XII-PHY-ACT-A3',
  title: 'Assembling a household circuit: three lamps, switches, a fuse and the mains',
  blurb: 'A mains board with live, neutral and earth, a cartridge fuse tray, three switches, three bulbs, a live and a neutral bar, a metal-cased heater, and a moving-iron ammeter and voltmeter. Wire the lamps in parallel, each with its own switch, with the fuse in the live line, and read the voltage across each lamp and the current in the main line as you switch them on one at a time. Then see what a circuit that works can get wrong: a switch in the neutral leaves the holder live, a fuse in the neutral protects nothing, a fuse too big for the flex lets the flex cook, a metal case without its earth lead waits for a hand — the neon tester and a (simulated) touch show it. The circuit is solved every frame as phasors: a filament takes ten times the current cold, two lamps in series do not share the voltage as you would expect, and a short circuit blows the fuse or trips the breaker in the step it begins.',
  class: 'XII',
  subject: 'Physics',
  unit: 'Activities · Electricity at home',
  accent: 'from-amber-300/20 to-rose-300/10',
};
