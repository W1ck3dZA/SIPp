import type { Grade } from './quality';

/** The same lines the API uses: good 4.0 and up, fair from 3.6, poor from 3.1, bad below. */
export const gradeOf = (mos: number): Grade =>
  mos >= 4 ? 'good' : mos >= 3.6 ? 'fair' : mos >= 3.1 ? 'poor' : 'bad';

export const GRADES: Record<Grade, { word: string; range: string; st: string }> = {
  good: { word: 'Good', range: '4.0 and up', st: 'st-ok' },
  fair: { word: 'Fair', range: '3.6 to 4.0', st: 'st-ok' },
  poor: { word: 'Poor', range: '3.1 to 3.6', st: 'st-wa' },
  bad: { word: 'Bad', range: 'under 3.1', st: 'st-bd' },
};

/** "4.3 Good", for tooltips and tables. */
export const mosText = (mos: number | null) =>
  mos === null ? 'No audio' : `${mos.toFixed(1)} ${GRADES[gradeOf(mos)].word}`;

export const pctText = (v: number | null) => (v === null ? 'None' : `${v.toFixed(v < 1 ? 2 : 1)}%`);
export const msText = (v: number | null) =>
  v === null ? 'None' : `${v.toLocaleString('en-GB')} ms`;
