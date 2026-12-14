import { getLeafShape, getScoredSessionQualities, getScoredSessionTypes, getTypeLeafStyle, isYoungLeaf, leafOutlinePoints, qualityTint, vineQualityTint, smoothOutlineArea, typeMotifColor, typeMotifPath, TREE_LEAF_TYPES } from './skia-leaf-styles';

it('uses the type recorded on each session, not the current work item', () => {
  const map = getScoredSessionTypes({ items: [{ type: 'Coding', sessions: [
    { id: 'old', taskType: 'Analysis' }, { id: 'new', taskType: 'Design' }, { id: 'missing', taskType: null },
  ] }] });
  expect(map.get('old')).toBe('Analysis');
  expect(map.get('new')).toBe('Design');
  expect(map.get('missing')).toBeNull();
  expect(map.has('unknown-session')).toBe(false);
});

it('keeps the exact scored quality and does not turn unknown into zero', () => {
  const map = getScoredSessionQualities({ items: [{ sessions: [
    { id: 'zero', qualityScore: 0 }, { id: 'precise', qualityScore: 0.66666 }, { id: 'unknown', qualityScore: null },
  ] }] });
  expect(map.get('zero')).toBe(0);
  expect(map.get('precise')).toBe(0.66666);
  expect(map.get('unknown')).toBeNull();
});

it('assigns nine distinct shape/pattern combinations and a neutral unknown', () => {
  const styles = TREE_LEAF_TYPES.map((type) => getTypeLeafStyle(type));
  expect(new Set(styles.map((style) => `${style.aspect}:${style.motif}`)).size).toBe(9);
  expect(new Set(styles.map((style) => style.motif)).size).toBe(9);
  expect(new Set(styles.map((style) => typeMotifPath(style.motif, 40, true))).size).toBe(9);
  for (const style of styles) expect(style.aspect * style.crossAspect).toBeCloseTo(1, 8);
  expect(getTypeLeafStyle(null)).toEqual(getTypeLeafStyle('FutureType'));
  expect(getTypeLeafStyle(null).neutral).toBe(true);
});

it('gives nine distinct silhouettes equal normalized area across the age range', () => {
  for (const quality of [0, 0.25, 0.5, 0.75, 1]) {
    const outlines = TREE_LEAF_TYPES.map((type) => leafOutlinePoints(type, quality, 1));
    expect(new Set(outlines.map((points) => JSON.stringify(points))).size).toBe(9);
    const areas = outlines.map(smoothOutlineArea);
    expect(Math.max(...areas) / Math.min(...areas)).toBeLessThan(1.001);
  }
});

it('tapers both the tip and the stem end for every type', () => {
  for (const type of TREE_LEAF_TYPES) {
    const points = leafOutlinePoints(type, 0.75, 1);
    const width = Math.max(...points.map((point) => Math.abs(point.y)));
    expect(Math.abs(points[1].y) / width).toBeLessThan(0.05);
    expect(Math.abs(points[31].y) / width).toBeLessThan(0.05);
  }
});

it('keeps the young leaf readable and changes age without assigning a quality to a cancelled leaf', () => {
  expect(isYoungLeaf(0.49)).toBe(true);
  expect(isYoungLeaf(0.5)).toBe(true);
  expect(isYoungLeaf(0.66)).toBe(true);
  expect(isYoungLeaf(0.67)).toBe(false);
  expect(typeMotifColor('valid', 0)).toBe('#15516f');
  expect(typeMotifColor('valid', 1)).toBe('#d2f2ff');
  expect(typeMotifColor('withered', null)).toBe('#f3d7b3');
});

it('changes maturity shape gradually without changing its area or inventing cancelled quality', () => {
  const shapes = [0, 0.25, 0.5, 0.75, 1].map((quality) => getLeafShape('Analysis', quality));
  for (let i = 1; i < shapes.length; i++) expect(shapes[i].aspect).toBeGreaterThan(shapes[i - 1].aspect);
  for (const shape of shapes) expect(shape.aspect * shape.crossAspect).toBeCloseTo(1, 8);
  expect(getLeafShape('Analysis', null)).toEqual(getTypeLeafStyle('Analysis'));
});

it('renders a scored zero as a rounder leaf while an unknown score stays neutral', () => {
  const proportion = (quality: number | null) => {
    const points = leafOutlinePoints('Coding', quality, 1);
    const width = Math.max(...points.map(point => point.x)) - Math.min(...points.map(point => point.x));
    const height = Math.max(...points.map(point => point.y)) - Math.min(...points.map(point => point.y));
    return width / height;
  };
  expect(proportion(0)).toBeLessThan(proportion(1));
  expect(proportion(0)).not.toBeCloseTo(proportion(null));
});

it('makes quality tint steadily darker while retaining the tree type colour', () => {
  const luminance = (color: string) => {
    const channels = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const scores = [0, 0.25, 0.5, 0.75, 1];
  const shades = scores.map((quality) => luminance(qualityTint('#287e9e', quality)));
  for (let index = 1; index < shades.length; index++) expect(shades[index]).toBeLessThan(shades[index - 1]);
  expect(qualityTint('#287e9e', 0.75)).not.toBe(qualityTint('#6682bd', 0.75));
});

it('keeps a zero-quality blue leaf visible against a pale background', () => {
  const color = vineQualityTint('#287e9e', 0);
  const channels = [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16));
  expect(channels.reduce((sum, channel) => sum + channel, 0) / 3).toBeLessThan(210);
  expect(qualityTint('#287e9e', 0)).toBe('#e1edf1');
  expect(qualityTint('#287e9e', 1)).toBe(vineQualityTint('#287e9e', 1));
});
