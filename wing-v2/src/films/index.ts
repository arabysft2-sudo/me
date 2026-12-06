// Every film in this project.
import { FilmDef } from '../types';
import { wing2 } from './wing2';
import { silence } from './silence';
import { silenceStills } from './silence/stills';
import { lightScale } from './light-scale';
import { lightScaleStills } from './light-scale/stills';
import { beanCastSheet, beanFaces, beanHero, beanScene, beanStills, beanTurntable } from './beans';

export const FILMS: FilmDef[] = [wing2, silence, silenceStills, lightScale, lightScaleStills, beanStills, beanScene, beanFaces, beanTurntable, beanCastSheet, beanHero];
