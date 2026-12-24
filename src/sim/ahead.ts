import { STOP_WINDOW, type Service } from './service';

/** What the driver's own screen says of the next stop: its name, how far it is or what to do there, and whether that is now. */
export interface Ahead { name: string; info: string; here: boolean }

/** Metres to the stop: in steps that a screen can follow at speed, and finer the closer it gets. */
function metres(d: number): string {
  if (d >= 100) return `${Math.round(d / 10) * 10} m`;
  if (d >= 20) return `${Math.round(d / 5) * 5} m`;
  return `${(Math.round(d * 2) / 2).toFixed(1).replace('.', ',')} m`;
}

/** In Norwegian, as all that the trams' screens say. */
export function aheadOf(service: Service, autopilot = false, paused = false): Ahead {
  const { tram, current: stop } = service, d = service.toStop, here = service.atStop && Math.abs(d) <= STOP_WINDOW;
  const info = paused ? 'Pause' : !tram.doorsOpen && tram.doors > 0 ? 'Dørene lukkes' : tram.doorsOpen ? (service.boarding > 0 ? `Påstigning, ${Math.ceil(service.boarding)} s` : 'Klar: lukk dørene')
    : !stop ? 'Ingen stopp videre på sporet' : here ? 'Åpne dørene' : d < 0 ? `${Math.abs(d).toFixed(0)} m forbi stoppet` : metres(d);
  return {
    name: stop?.site.name ?? (service.mode.kind === 'free' ? 'Fri kjøring' : 'Endeholdeplass'),
    info: [info, service.stopRequested && 'Stoppsignal', autopilot && 'Autopilot'].filter(Boolean).join(' · '),
    here: !paused && (here || (tram.doorsOpen && service.boarding === 0)),
  };
}
