/** A careful student's method at the LDR bench, as pure helpers: a run of distances spread over a factor of twelve, and the ohms range that keeps the digits. */
export const DISTANCES = [10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 90, 105, 120];
export const WAIT = 30;   // seconds of bench time to let the cell settle after a move

/** The lowest ohms range (index) that is not over-ranged for a value in Ω: the one with the most digits. */
export const rangeFor = (ohms) => [200, 2000, 2e4, 2e5, 2e6].findIndex((fs) => ohms < fs * 0.999);
