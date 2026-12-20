import { SITE } from './land';

/** The ground of Sinsenkrysset as triangles that end exactly at the walls of the cuttings, with the floors between them: see cuts/site.ts. */
export const fine: typeof SITE.fine = (...a) => SITE.fine(...a);
