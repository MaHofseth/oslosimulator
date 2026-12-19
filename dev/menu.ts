import type { NetworkData } from '../src/map';
import { Menu } from '../src/menu';

// Tries the start menu without the game.
const load = async (url: string): Promise<NetworkData> => {
  const r = await fetch(url);
  if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(url);
  return r.json();
};
const net = await load('/map/network.json');
const menu = new Menu(net), log: unknown[] = [];
const sky = { clear: '#8fb6d4', rain: '#7f8c95', snow: '#dfe6ea' };
menu.onWeather = (w) => { log.push(w); document.body.style.background = sky[w]; };
menu.onChoice = (m) => log.push(m);
menu.onStart = (mode, weather) => { log.push({ start: mode, weather }); menu.hide(); setTimeout(() => menu.show(), 1500); };
menu.show();
Object.assign(window, { menu, log });
