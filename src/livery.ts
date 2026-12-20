import type { Kind } from './vehicle/kinds';

/** The trams to choose from: each type as it is every day, two of them dressed up for Christmas, and one as it was when new. */
export type Livery = 'standard' | 'sl95' | 'sl79' | 'christmas' | 'christmas79' | 'original79';
export const festive = (l: Livery): boolean => l === 'christmas' || l === 'christmas79';
export const typeOf = (l: Livery): Kind => (l === 'sl95' ? 'sl95' : l === 'sl79' || l === 'christmas79' || l === 'original79' ? 'sl79' : 'sl18');

/** Everything there is to drive, paint and all. */
export type Choosable = Livery | 'car';
export interface Skin { id: Choosable; name: string; note: string }
/** The vehicles in the order they stand in the menu, and what each can look like, the everyday one first. */
export const VEHICLES: readonly { id: Kind | 'car'; name: string; skins: readonly Skin[] }[] = [
  { id: 'sl18', name: 'SL18', skins: [
    { id: 'standard', name: 'Standard', note: 'Today’s tram: 34 metres, with a cab at each end' },
    { id: 'christmas', name: 'Juletrikken', note: 'The Christmas tram, with lights along the roof and snowflakes' },
  ] },
  { id: 'sl95', name: 'SL95', skins: [{ id: 'sl95', name: 'Standard', note: 'Built in Italy: 33 metres, with a cab at each end' }] },
  { id: 'sl79', name: 'SL79', skins: [
    { id: 'sl79', name: 'Standard', note: 'The old one: 22 metres, with steps up from the street' },
    { id: 'original79', name: 'Original 1982', note: 'As the first of them were painted when new' },
    { id: 'christmas79', name: 'Juletrikken', note: 'The old tram, dressed up for Christmas' },
  ] },
  { id: 'car', name: 'Fagleder', skins: [{ id: 'car', name: 'Standard', note: 'The traffic controller’s van, for any street in town' }] },
];
export const vehicleOf = (id: Choosable) => VEHICLES.find((v) => v.skins.some((s) => s.id === id))!;
/** What it is called with its paint: the everyday one goes without saying. */
export const nameOf = (id: Choosable): string => { const { name, skins } = vehicleOf(id), at = skins.findIndex((s) => s.id === id); return at ? `${name} ${skins[at].name}` : name; };
