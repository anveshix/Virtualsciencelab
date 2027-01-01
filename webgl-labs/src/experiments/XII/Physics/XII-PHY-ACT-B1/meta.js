/** Catalogue entry for XII-PHY-ACT-B1. Plain data: read by the index, the verifier and the probe runner. */
export default {
  code: 'XII-PHY-ACT-B1',
  title: 'Identifying a diode, an LED, a resistor and a capacitor',
  blurb: 'A tray of eight unlabelled parts (two resistors, two diodes, two LEDs, two capacitors, shuffled for each bench), a jig with two clips and a multimeter. Look at each under the lens, then test it both ways round: a resistor reads the same both ways; a junction conducts one way only (a silicon diode about 0.6 V on the diode range, an LED 1.7 to 2.1 V, neither turned on by the 0.45 V of the ohms ranges); a capacitor charges, so its reading climbs from zero and ends at OL. The charging is timed: a big capacitor is slow enough to watch on a low range, a small one is over before the first display and looks open until a high range is chosen. The display lags the clip, a capacitor keeps the charge it was given and must be discharged, and fingers on both legs put a body across the part.',
  class: 'XII',
  subject: 'Physics',
  unit: 'Activities · Electricity',
  accent: 'from-violet-300/20 to-amber-300/10',
};
