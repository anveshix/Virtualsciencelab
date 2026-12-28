/**
 * robot.mjs — a student at the XII-PHY-A04 bench, working the store the interface drives. The verifier uses it to hold the bench to the numbers a careful student should get, and
 * then to make each mistake on purpose.
 */
import { useHalfDeflection as S } from './engine/useHalfDeflection.js';
import { galvRobot, LOOP, SHUNT } from '../../../../shared/galv/robot.mjs';

export const get = () => S.getState();
export { LOOP, SHUNT };
export const { settle, wireUp, rewire, setBox, look, rest, zeroNoted, chooseR, open, halve, pair, careful } = galvRobot(get);
