import type { Network } from './network';
import { Service, startOf } from './service';
import { ADHESION, TRAM, traction, type Drive, type Weather } from './tram';
import type { Mode } from './types';

/** Acceleration and braking the autopilot aims for, m/s2. */
const GENTLE = 0.9;

/** What other trams mean for this one: metres until it must stand still, and whether to stay at the stop for now. */
export interface Traffic { room: number; wait: boolean }
const FREE: Traffic = { room: Infinity, wait: false };

/**
 * Drives a Service through the same controls a person has. On a line it drives the timetable; roaming, it
 * follows the points as they lie, calls at stops, and changes ends at the buffers.
 */
export function autopilot(service: Service, traffic: Traffic = FREE): void {
  const { tram, path } = service, { type } = tram;
  if (tram.emergency && tram.v === 0) tram.emergency = false; // stopped by the train protection: on again once the way is clear
  if (tram.doorsOpen) {
    tram.setNotch(-5);
    if (service.boarding === 0 && !traffic.wait) service.toggleDoors();
    return;
  }
  // Already a little past the marker is as good as it gets, so serve the stop from there.
  if (service.atStop && service.toStop < 2.5) { if (service.doorMode === 'off') service.setDoorMode('asked'); service.toggleDoors(); return; } // a switched-off door switch goes to the middle first
  const buffers = path.deadEnd && path.end - tram.s - 0.2; // close up to them: at Gaustadalléen the rear is only just off the points then
  if (buffers !== false && tram.v === 0 && buffers < 2.5 && service.changeEnds()) return service.ownTrack();

  // Gentler than the tram can do, so that the timetable built from this leaves a person room. Downhill in snow
  // there is hardly any braking to spare, so look at the steepest part just ahead.
  const down = 9.81 * Math.min(0, ...[-type.length / 2, 0, 30, 60].map((d) => path.grade(tram.s + d)));
  const brake = Math.max(0.1, Math.min(GENTLE, Math.min(0.85 * type.maxBrake, 0.7 * ADHESION[tram.weather] * 9.81) + down));
  /** Fastest speed now that still allows slowing to `v` in `d` metres. */
  const reach = (d: number, v: number) => Math.sqrt(v * v + 2 * brake * Math.max(0, d));

  let target = service.limit / 3.6 - 0.4;
  for (let l = path.nextLimit(tram.s); l && l.s < tram.s + 600; l = path.nextLimit(l.s)) target = Math.min(target, reach(l.s - tram.s - 3, l.v / 3.6 - 0.4));
  const holds: number[] = [];
  if (service.current) holds.push(service.toStop);
  if (buffers !== false) holds.push(buffers);
  if (traffic.room < Infinity) holds.push(traffic.room);
  const signal = service.nextSignal;
  if (signal && signal.aspect !== 'go') holds.push(signal.s - tram.s - 2);
  for (const d of holds) target = Math.min(target, d > 0.4 ? Math.max(0.35, reach(d - 1, 0)) : 0);

  if (target === 0) { tram.setNotch(-5); return; }
  const want = Math.max(-type.maxBrake, Math.min(GENTLE, (target - tram.v) * 1.2)); // the tram sees to the slope itself
  if (want < 0) tram.setNotch((want / type.maxBrake) * 5);
  else tram.setNotch(Math.min(Math.round((want / type.maxAccel) * 5), Math.floor((traction(tram.weather, tram.v, type) / type.maxAccel) * 5)), true); // no wheelspin
}

const timetables = new WeakMap<Network, Map<string, number[]>>();

/** An achievable timetable for a trip: the autopilot drives the whole line, with a little slack added. Kept per line, weather and type of tram, whatever stop a trip starts at. */
export function buildTimetable(network: Network, mode: Mode, weather: Weather = 'clear', slack = 1.04, type: Drive = TRAM): number[] {
  if (mode.kind === 'free') return [];
  let known = timetables.get(network);
  if (!known) timetables.set(network, known = new Map());
  const key = `${mode.line}/${mode.dir}/${weather}/${slack}/${type.length}`, times: number[] = known.get(key) ?? [], at = () => { const i = startOf(mode, times.length); return i ? times.slice(i).map((t) => t - times[i]) : times; };
  if (times.length) return at();
  const service = new Service(network, { ...mode, from: 0 }, weather, () => 0.5, type);
  service.timetable = []; service.alone = true;
  service.onStop = (event, i) => { if (event === 'arrived') times[i] = Math.round(service.time * slack); };
  while (!service.finished && service.time < 3 * 3600) { autopilot(service); service.step(1 / 20); }
  known.set(key, times);
  return at();
}
