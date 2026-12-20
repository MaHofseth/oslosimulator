import { SL79, SL95 } from '../src/sim/drives';
import { testLines } from './sim-shared';

testLines('clear', { SL95, SL79 });
testLines('snow', { SL95, SL79 });
