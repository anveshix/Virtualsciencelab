/**
 * Titles are set in capitals by the interface, and a capital mu is drawn as a Latin M, rho as P, eta as H: a symbol must stay as it was
 * written. Splits a title so that the runs of lower-case Greek (odd places in the result) can be left in their own case.
 */
export const splitGreek = (text) => String(text).split(/([α-ωµ]+)/u);
