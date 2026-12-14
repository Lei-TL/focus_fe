type LeafArt = {
  length: number;
  tipY: number;
  widthFit: number;
  heightFit: number;
  folded: boolean;
  outline: string;
  underside: string;
  fill: string;
  shadow: string;
  light: string;
  edge: string;
};

// The vectors are authored around the petiole tip at (0, 0).
const folded: LeafArt = {
  length: 99,
  tipY: -31,
  widthFit: 0.9,
  heightFit: 0.66,
  folded: true,
  outline: 'M0 0 C12 -12 19 -26 44 -26 C66 -27 85 -20 99 -31 C88 -12 70 1 51 5 C27 10 11 4 0 0Z',
  underside: 'M0 0 C27 -1 65 -9 99 -31 C88 -12 70 1 51 5 C27 10 11 4 0 0Z',
  fill: '#6da6a7',
  shadow: '#3a777d',
  light: '#acd9cb',
  edge: '#335e69',
};
const opening: LeafArt = {
  length: 111,
  tipY: -15,
  widthFit: 0.93,
  heightFit: 0.59,
  folded: false,
  outline: 'M0 0 C10 -6 20 -31 43 -36 C72 -42 90 -22 111 -15 C94 -4 81 18 59 21 C34 27 16 11 0 0Z',
  underside: 'M0 0 C29 3 70 -4 111 -15 C94 -4 81 18 59 21 C34 27 16 11 0 0Z',
  fill: '#428fa8',
  shadow: '#225f7d',
  light: '#82bbc9',
  edge: '#245575',
};
const open: LeafArt = {
  length: 121,
  tipY: -20,
  widthFit: 0.95,
  heightFit: 0.69,
  folded: false,
  outline: 'M0 0 C12 -10 25 -40 53 -39 C76 -39 92 -19 121 -20 C106 -9 90 16 67 24 C39 34 17 11 0 0Z',
  underside: 'M0 0 C33 4 78 -5 121 -20 C106 -9 90 16 67 24 C39 34 17 11 0 0Z',
  fill: '#377aa5',
  shadow: '#1b4b6d',
  light: '#67a7be',
  edge: '#1a4c73',
};

export const leafLightPlane = 'M12 -8 C27 -25 44 -23 56 -20 C68 -17 73 -19 83 -20 C66 -13 45 -19 18 -4Z';
export const leafFoldPlane = 'M25 8 C48 10 73 -1 91 -8 C80 1 64 11 42 14Z';

export function scoredVineLeafArt(quality: number) {
  if (quality < 0.35) return folded;
  if (quality < 0.8) return opening;
  return open;
}
