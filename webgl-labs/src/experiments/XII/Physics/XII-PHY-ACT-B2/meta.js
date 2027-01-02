/** Catalogue entry for XII-PHY-ACT-B2. Plain data: read by the index, the verifier and the probe runner. */
export default {
  code: 'XII-PHY-ACT-B2',
  title: 'One-way flow in a diode and an LED, and testing working order',
  blurb: 'Three diodes and three LEDs, two of them faulty (one open, one short-circuited), a multimeter and a jig with two clips. Clip each part on both ways round, on the diode range and on the ohms ranges, and decide: conducting one way only and blocking the other is a working junction; open both ways is a broken one; nearly zero volts both ways is a shorted one. The forward drop tells what it is made of (germanium about 0.25 V, silicon about 0.6, an LED 1.7 to 2.0) and a working LED glows faintly on the diode range. The ohms ranges only drive 0.45 V, too little to turn on silicon or an LED, so a good junction reads OL both ways there and looks open; fingers on both legs put a body across the part; and forward and reverse readings are only comparable on the same range.',
  class: 'XII',
  subject: 'Physics',
  unit: 'Activities · Electricity',
  accent: 'from-rose-300/20 to-amber-300/10',
};
