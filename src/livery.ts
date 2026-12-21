import type { Kind } from './vehicle/kinds';

/** The trams to choose from: each type as it is every day, two of them dressed up for Christmas, and one as it was when new. */
export type Livery = 'standard' | 'sl95' | 'sl79' | 'christmas' | 'christmas79' | 'original79' | 'mx3000';
export const festive = (l: Livery): boolean => l === 'christmas' || l === 'christmas79';
export const typeOf = (l: Livery): Kind => (l === 'sl95' || l === 'mx3000' ? l : l === 'sl79' || l === 'christmas79' || l === 'original79' ? 'sl79' : 'sl18');

/** Everything there is to drive, paint and all. */
export type Choosable = Livery | 'car';
export interface Skin { id: Choosable; name: string }
/** The vehicles in the order they stand in the menu, and what each can look like, the everyday one first. */
export const VEHICLES: readonly { id: Kind | 'car'; name: string; skins: readonly Skin[]; /** Said beside the name, where there is something to say. */ note?: string }[] = [
  { id: 'sl18', name: 'SL18', skins: [
    { id: 'standard', name: 'Standard' },
    { id: 'christmas', name: 'Juletrikken' },
  ] },
  { id: 'sl95', name: 'SL95', skins: [{ id: 'sl95', name: 'Standard' }] },
  { id: 'sl79', name: 'SL79', skins: [
    { id: 'sl79', name: 'Standard' },
    { id: 'original79', name: 'Original 1982' },
    { id: 'christmas79', name: 'Juletrikken' },
  ] },
  { id: 'mx3000', name: 'MX3000', note: 'the metro train: no pantograph, never on tram track in real life', skins: [{ id: 'mx3000', name: 'Ruter' }] },
  { id: 'car', name: 'Fagleder', skins: [{ id: 'car', name: 'Standard' }] },
];
export const vehicleOf = (id: Choosable) => VEHICLES.find((v) => v.skins.some((s) => s.id === id))!;
/** What it is called with its paint: the everyday one goes without saying. */
export const nameOf = (id: Choosable): string => { const { name, skins } = vehicleOf(id), at = skins.findIndex((s) => s.id === id); return at ? `${name} ${skins[at].name}` : name; };
