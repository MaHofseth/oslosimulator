import type { NetworkData } from '../src/map';
import { autopilot } from '../src/sim/autopilot';
import { Network } from '../src/sim/network';
import { Service } from '../src/sim/service';
import { spotOf } from '../src/sim/travel';
import { Travel } from '../src/travel';

// Tries the fast-travel map without the game. ?line=13 drives a line, ?car has the car; G opens.
const net: NetworkData = await (await fetch('/map/network.json')).json(), network = new Network(net), ask = new URLSearchParams(location.search);
const line = ask.get('line'), service = new Service(network, line ? { kind: 'line', line, dir: Number(ask.get('dir')) as 0 | 1 } : { kind: 'free', depot: 'grefsen' });
for (let i = 0; i < 6000; i++) { autopilot(service); service.step(0.05); }
const log: unknown[] = [];
let car = ask.has('car') ? spotOf(network, net.stops[40]) : undefined;
const travel = new Travel(net, {
  service: () => service, car: () => car, opened: () => log.push('opened'),
  moved: async (to) => { log.push(to); if (car) car = to; await new Promise((r) => setTimeout(r, 300)); },
});
addEventListener('keydown', (e) => { log.push(e.code); if (e.code === 'KeyG') { e.preventDefault(); travel.show(); } });
document.body.append(Object.assign(document.createElement('button'), { textContent: 'Fast travel', onclick: () => travel.show() }));
travel.show();
Object.assign(window, { travel, service, log });
