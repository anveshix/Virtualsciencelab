/** Catalogue entry for XII-PHY-ACT-B3. Plain data: read by the index, the verifier and the probe runner. */
export default {
  code: 'XII-PHY-ACT-B3',
  title: 'Light intensity and the resistance of an LDR',
  blurb: 'A cadmium-sulphide cell in a holder at the zero of a metre rule, a lamp on a sliding carriage and a multimeter on its ohms ranges. The illuminance falls as 1/d² and the cell’s resistance as E to the power −γ, so R grows as d to the power 2γ, and the slope of log R against log d is 2γ. The bench is not ideal: the cell answers slowly (a fast lag and a slow tail, slower when it goes darker), the mains drift moves the lamp’s light by three times as much, a lit room puts a constant light on the cell and flattens the far end of the graph, the filament sits behind the glass a bulb-radius from the pointer you read, the cell warms under a close lamp, and a coarse range throws digits away. Choose the room, the mark you read and the range, wait for the display to settle, and find γ.',
  class: 'XII',
  subject: 'Physics',
  unit: 'Activities · Electronic devices',
  accent: 'from-amber-300/20 to-sky-300/10',
};
