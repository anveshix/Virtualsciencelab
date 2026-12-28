/**
 * status.js — what every circuit bench says about itself when the student has just done something, or something has failed. A lab's own status() asks this first and
 * goes on to its own advice when it returns null. Pure.
 */

/** The message of the last action, or the failure that has tripped the bench. */
export function benchStatus(s) {
  if (s.message && s.message.at === s.acts) return { key: s.message.key, tone: s.message.tone ?? 'warn', title: s.message.title, detail: s.message.detail };
  if (s.power === 'tripped') {
    const last = [...s.incidents].reverse().find((i) => i.trip);
    return { key: 'tripped', tone: 'bad', title: 'Something has failed', detail: `${last ? last.text : ''} Open the key, correct the wiring, then replace what failed — the same mistake will break it again.` };
  }
  return null;
}
