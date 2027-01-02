/** Catalogue entry for XII-PHY-A06. Plain data: read by the index, the verifier and the probe runner. */
export default {
  code: 'XII-PHY-A06',
  title: 'Frequency of the AC mains by a sonometer',
  blurb: 'Drive a sonometer wire from the mains through a step-down transformer and find where it resonates. A horseshoe magnet across a brass wire carrying the current pushes it once a cycle, at the mains frequency; an electromagnet under an iron wire pulls it on both half cycles, so the wire is driven at twice the mains. Set the rheostat, put the magnet at the middle, load the wire, slide the bridge until the rider is thrown, read both bridge edges through the lenses and work out f = (1/2l)√(T/μ) for every load: the mean is the driving frequency, and the mains is that divided by one or by two. The grid wanders a tenth of a hertz, an electromagnet cannot move a brass wire, an iron wire in a horseshoe magnet answers at both frequencies, and the wire connected straight to the 230 V mains burns through at once.',
  class: 'XII',
  subject: 'Physics',
  unit: 'Unit VII · Electromagnetic induction and alternating currents',
  accent: 'from-amber-300/20 to-rose-300/10',
};
