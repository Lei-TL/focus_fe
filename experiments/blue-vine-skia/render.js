import { paintVine } from './paint.js';
import { layout } from './layout.js';

// World units at 2/3 of the 2172×724 concept. The soil, not the pot bottom,
// is the origin of each turtle. The five scenes share the same scale.
export const WIDTH = 1448;
export const HEIGHT = WIDTH / 3;
export const SOIL = 356;
export const CENTERS = [180,452,722,988,1270];

// Bounds, petiole insertion point & blade tip in the transparent atlas.
// The heart notch, not the sprite's bounding box, is joined to the petiole.
const sprites = [
  [[49,44,480,510],[283,106],[281,504]],
  [[550,49,980,511],[785,110],[745,505]],
  [[1057,47,1488,511],[1311,107],[1246,505]],
  [[77,561,453,961],[312,617],[151,954]],
  [[623,565,915,953],[803,609],[724,945]],
  [[1173,576,1387,924],[1305,611],[1241,918]],
];
const variant = { Coding:0, Debugging:2, CodeReview:1, Testing:3 };
export function bladeIndex(leaf) {
  if (leaf.quality < .35) return 5;
  if (leaf.quality < .55) return 4;
  return variant[leaf.type] ?? 0;
}
export function createRenderer(ck, element, art) {
  let surface;
  try {
    surface = ck.MakeWebGLCanvasSurface(element);
  } catch {
    // CanvasKit throws on machines without WebGL. A canvas with an existing
    // GL context cannot take a 2D context, so use a clean element for CPU.
  }
  if (!surface) {
    const fresh=element.cloneNode(false);
    element.replaceWith(fresh);
    surface=ck.MakeSWCanvasSurface(fresh);
  }
  if (!surface) throw new Error('Không tạo được bề mặt Skia.');
  const canvas = surface.getCanvas();
  const brush = new ck.Paint();
  brush.setAntiAlias(true);
  const bitmaps = {};
  for (const [name,bytes] of Object.entries(art)) {
    const image = ck.MakeImageFromEncoded(bytes);
    if (!image) throw new Error('Không đọc được '+name);
    bitmaps[name] = image;
  }
  const pixels = element.width / WIDTH;
  const scenes = CENTERS.map((_,i)=>layout(i+1));
  const targets = [];
  let origin, stage;
  let focus;
  function stamp(image,src,dst,alpha=1) {
    brush.setColor(ck.Color(255,255,255,alpha));
    canvas.drawImageRectOptions(image,src,dst,ck.FilterMode.Linear,ck.MipmapMode.Linear,brush);
  }
  // Pre-filter the cutouts once. Explicit 2:1 passes also work on CPU and
  // on WebGL drivers that skip mipmaps for subrects of transparent atlases.
  function reduce(source) {
    const w = source.width(), h = source.height();
    const small = ck.MakeSurface(Math.ceil(w/2),Math.ceil(h/2));
    if (!small) throw Error('Không tạo được ảnh thu nhỏ.');
    small.getCanvas().drawImageRectOptions(source,[0,0,w,h],[0,0,w/2,h/2],
      ck.FilterMode.Linear,ck.MipmapMode.None,brush);
    small.flush();
    const result=small.makeImageSnapshot();
    small.delete();
    return result;
  }
  for (const key of ['leaves','pot']) {
    for(let i=0;i<2;i++){
      const old=bitmaps[key];
      bitmaps[key]=reduce(old);
      old.delete();
    }
  }
  bitmaps.buds=reduce(bitmaps.leaves);
  const tone = ck.ColorFilter.MakeMatrix([
    .79,.06,.04,0,.045,
    .04,.86,.05,0,.014,
    .06,.07,.83,0,.018,
    0,0,0,1,0
  ]);
  function drawBlade(c,leaf) {
    const [bounds,stem,tip] = sprites[bladeIndex(leaf)];
    const offsetX = tip[0]-stem[0], offsetY = tip[1]-stem[1];
    const sy = leaf.length / Math.hypot(offsetX,offsetY);
    const sx = leaf.width / (bounds[2]-bounds[0]);
    const mirror = Math.cos(leaf.angle)<0 ? -1 : 1;
    const {x,y} = leaf.anchor;
    const turn = Math.atan2(offsetY*sy,offsetX*sx*mirror);
    c.save();
    c.translate(x,y);
    c.rotate((leaf.angle-turn)*180/Math.PI,0,0);
    c.scale(sx*mirror,sy);
    c.translate(-stem[0],-stem[1]);
    const bud=leaf.length<38;
    brush.setColorFilter(tone);
    stamp(bud ? bitmaps.buds : bitmaps.leaves,bounds.map(v=>v/(bud?8:4)),bounds,focus && leaf.parentId!==focus ? .46 : 1);
    brush.setColorFilter(null);
    c.restore();
    targets.push({leaf, stage, x:origin+x+leaf.length*.43*Math.cos(leaf.angle),
      y:SOIL+y+leaf.length*.43*Math.sin(leaf.angle)});
  }
  function drawPot() {
    // Contact shading and the wider, weaker shadow cast to the left.
    for (let i=12;i>0;i--){
      brush.setColor(ck.Color(87,45,31,.034));
      canvas.drawOval([-61-i*2,95-i*.52,36+i,104+i*.42],brush);
    }
    brush.setColor(ck.Color(75,32,15,.38));
    canvas.drawOval([-42,97,38,105],brush);
    canvas.save();
    canvas.translate(-39,105);
    canvas.rotate(-9,0,0);
    for (let i=0;i<5;i++){
      brush.setColor(ck.Color(85,35,24,.075));
      canvas.drawOval([-85-i, -13-i, 76+i, 11+i],brush);
    }
    canvas.restore();
    stamp(bitmaps.pot,[93,95,1161,1167].map(v=>v/4),[-65,-16,65,104]);
  }
  function render(seconds,wind,branch) {
    focus=branch;
    targets.length=0;
    canvas.save();
    canvas.scale(pixels,pixels);
    stamp(bitmaps.window,[0,0,2172,724],[0,0,WIDTH,HEIGHT]);
    scenes.forEach((scene,i)=>{
      origin=CENTERS[i];stage=scene.stage;
      canvas.save();
      canvas.translate(origin,SOIL);
      drawPot();
      paintVine(ck,canvas,scene,seconds+i*.32,wind,drawBlade);
      canvas.restore();
    });
    canvas.restore();
    surface.flush();
  }
  return { render, scenes, targets, dispose(){
    tone.delete();brush.delete();
    for(const image of Object.values(bitmaps)) image.delete();
    surface.delete();
  }};
}
