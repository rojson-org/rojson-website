import gsap from "gsap";
import {
  CanvasTexture, Color, Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearMipmapLinearFilter, Mesh,
  PerspectiveCamera, PlaneGeometry, Raycaster, Plane, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer,
} from "three";

export const RECORDS = 180;
export const FIELDS = ["id", "name", "age", "occupation"];
const NAMES = ["Rodolfo", "Kelly", "Gustavo", "Mariana", "Lucas", "Amelia", "Noah", "Ines", "Oscar", "Priya", "Hugo", "Chloe", "Mateo", "Yuki", "Emma", "Omar", "Lena", "Diego", "Aisha", "Felix", "Nora", "Ravi", "Sofia", "Leo"];
const OCCUPATIONS = ["IT", "Administration", "Construction", "Marketing", "Engineering", "Design", "Finance", "Logistics"];
const FONT_SIZE = 44, ATLAS_WIDTH = 2048, ROW = 60;
const LINE = 1.55, PITCH = 1.36, COLUMN_GAP = 1.5, PAD = 0.16, ACROSS = 3, RECORD = 61;
const KIND = { value: 0, key: 1, mark: 2, rule: 3 };

function random(seed) {
  let x = seed;
  return () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
}

function people() {
  const next = random(7), pick = (list) => list[Math.floor(next() * list.length)];
  return Array.from({ length: RECORDS }, (_, i) => ({ id: i + 1, name: pick(NAMES), age: 18 + Math.floor(next() * 60), occupation: pick(OCCUPATIONS) }));
}

function buildPieces(character) {
  const records = people(), next = random(11), pieces = [];
  const widths = FIELDS.map((field) => Math.max(field.length, ...records.map((x) => String(x[field]).length)) * character + PAD * 2);
  const total = widths.reduce((a, b) => a + b) + COLUMN_GAP * (FIELDS.length - 1);
  const lefts = widths.map((_, i) => widths.slice(0, i).reduce((a, b) => a + b, 0) + COLUMN_GAP * i - total / 2);
  const slots = FIELDS.map(() => new Map());
  const lines = Math.ceil(RECORDS / ACROSS);

  const add = (text, kind, field, wall, column, rule, fades) => {
    const width = text.length * character + PAD * 2, middle = (left) => left - PAD + width / 2;
    pieces.push({
      text, kind, field, width, fades, seed: next(), delay: next(),
      wall: [middle(wall[0]), wall[1]], column: [middle(column[0] + PAD), column[1]], rule: [middle(rule[0] + PAD), rule[1]],
    });
  };
  records.forEach((record, i) => {
    const y = (lines / 2 - Math.floor(i / ACROSS)) * LINE;
    let x = ((i % ACROSS) - ACROSS / 2) * RECORD * character;
    const mark = (text, space) => { add(text, KIND.mark, 0, [x, y], [x, y], [x, y], [1, 0]); x += (text.length + space) * character; };
    mark("{", 1);
    FIELDS.forEach((field, column) => {
      const text = String(record[field]), left = lefts[column], row = -(i + 1.25) * PITCH;
      add(field, KIND.key, column, [x, y], [left, 0], [left, 0], [i ? 1 : 0, 0]);
      x += field.length * character + PAD;
      mark(":", 1);
      const seen = slots[column];
      if (!seen.has(text)) seen.set(text, seen.size);
      const isFirst = seen.get(text) === seen.size - 1 && !pieces.some((p) => p.kind === KIND.value && p.field === column && p.text === text);
      const rule = field === "age" ? row : field === "id" ? -(Math.min(i, 1) + 1.25) * PITCH : -(seen.get(text) + 1.25) * PITCH;
      add(text, KIND.value, column, [x, y], [left, row], [left, rule], [0, field === "age" || (field === "id" ? i === 0 : isFirst) ? 0 : 1]);
      x += text.length * character + PAD * 0.5;
      mark(column === FIELDS.length - 1 ? "}" : ",", 1);
    });
  });
  ["+1", `x${RECORDS}`].forEach((text, i) => {
    const at = [lefts[0], -(i + 2.25) * PITCH];
    add(text, KIND.rule, 0, at, at, at, [0, 0]);
  });
  const layer = (p) => (p.kind === KIND.key ? (p.fades[0] ? 2 : 3) : p.kind === KIND.mark ? 0 : 1);
  return { pieces: pieces.sort((a, b) => layer(a) - layer(b)), total };
}

function buildAtlas(texts, family) {
  const canvas = document.createElement("canvas"), context = canvas.getContext("2d");
  const places = new Map();
  let x = 0, y = 0;
  for (const [text, width] of texts) {
    const w = Math.ceil(width * FONT_SIZE);
    if (x + w > ATLAS_WIDTH) { x = 0; y += ROW; }
    places.set(text, [x, y, w]);
    x += w + 4;
  }
  canvas.width = ATLAS_WIDTH;
  canvas.height = 2 ** Math.ceil(Math.log2(y + ROW));
  context.font = `500 ${FONT_SIZE}px ${family}`;
  context.fillStyle = "#fff";
  context.textBaseline = "middle";
  for (const [text, [left, top]] of places) context.fillText(text, left + PAD * FONT_SIZE, top + ROW / 2);
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  return { texture, area: (text) => { const [l, t, w] = places.get(text); return [l / canvas.width, 1 - (t + ROW) / canvas.height, w / canvas.width, ROW / canvas.height]; } };
}

const vertexShader = `
attribute vec4 area; attribute vec2 size; attribute vec2 wall; attribute vec2 column; attribute vec2 rule;
attribute vec4 traits; attribute vec2 fades;
uniform float uIntro, uNames, uColumns, uRules, uFocus, uPack, uTime, uLens, uDepth, uWide;
uniform vec2 uMouse, uTarget;
varying vec2 vUv, vPart; varying float vAlpha, vKey, vLight;
float ease(float t) { t = clamp(t, 0., 1.); return t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.; }
float turn(float p, float delay, float spread) { return ease(p * (1. + spread) - delay * spread); }
void main() {
  float kind = traits.x, field = traits.y, delay = traits.z, seed = traits.w;
  float isKey = step(.5, kind) * step(kind, 1.5), isMark = step(1.5, kind) * step(kind, 2.5), isRule = step(2.5, kind), isValue = 1. - isKey - isMark - isRule;
  float intro = turn(uIntro, delay, 1.2);
  float gather = turn(uColumns, isKey > .5 ? delay * .45 : .35 + delay * .65, 1.3);
  float merge = turn(uRules, delay, 1.);
  float pack = turn(uPack, delay, .7);
  vec3 place = vec3(mix(mix(wall, column, gather), rule, merge), 0.);
  place.z += sin(gather * 3.14159) * (3. + seed * 11.) + sin(merge * 3.14159) * (1. + seed * 5.) + sin(pack * 3.14159) * seed * 6.;
  place.z += (1. - intro) * (18. + seed * 46.);
  float near = exp(-dot(place.xy - uMouse, place.xy - uMouse) / 60.) * uLens;
  place.z += near * (3.5 + sin(uTime * 2. + seed * 6.28) * .8);
  place = mix(place, vec3(uTarget, 0.), pack);
  float grow = mix(1., 1.12, isKey * gather) * (1. - pack * .92);
  vec4 seen = modelViewMatrix * vec4(place + vec3(position.xy * size * grow, 0.), 1.);
  gl_Position = projectionMatrix * seen;
  float alpha = intro;
  alpha *= 1. - fades.x * mix(smoothstep(.82, 1., gather), smoothstep(0., .5, uColumns * 3.), isMark);
  alpha *= 1. - fades.y * smoothstep(.8, 1., merge);
  alpha *= mix(1., .16, uNames * (1. - gather) * (isValue + isMark));
  alpha *= mix(1., smoothstep(.75, 1., uRules), isRule);
  alpha *= mix(1., .1, uFocus * step(.5, abs(field - 2.)));
  alpha *= 1. - smoothstep(.7, 1., pack);
  alpha *= mix(.45, 1., isKey + isValue + isRule);
  alpha *= mix(1., mix(.6, 1., uNames), isKey);
  alpha *= mix(mix(.4, .85, min(near, 1.)), 1., uNames);
  float waiting = uNames * (1. - gather) * (1. - isRule);
  alpha *= mix(1., .42, waiting * isKey);
  alpha *= mix(1., mix(.05, 1., smoothstep(-.3, .3, gl_Position.x / gl_Position.w)), waiting * uWide);
  alpha *= 1. - .7 * sin(gather * 3.14159);
  alpha *= 1. - isKey * fades.x * smoothstep(.02, .6, gather);
  float distance = -seen.z / uDepth;
  alpha *= 1. - smoothstep(1.15, 2.1, distance);
  alpha *= smoothstep(.02, .3, distance);
  vAlpha = alpha; vKey = isKey; vLight = near; vUv = area.xy + uv * area.zw; vPart = uv;
}`;

const fragmentShader = `
uniform sampler2D uAtlas; uniform vec3 uAccent;
varying vec2 vUv, vPart; varying float vAlpha, vKey, vLight;
void main() {
  if (vAlpha < .01) discard;
  float ink = min(1., texture2D(uAtlas, vUv).a * 1.45);
  float tile = vKey * step(.04, vPart.y) * step(vPart.y, .96);
  vec3 color = mix(vec3(1.), mix(uAccent, vec3(0.), ink), vKey);
  gl_FragColor = vec4(color, vAlpha * mix(ink, max(ink, tile), vKey));
  #include <colorspace_fragment>
}`;

/**
 * Draws the records on the canvas. `state` holds the progress of each stage, from 0 to 1, and is read on every frame:
 * intro, names, columns, rules, focus, pack, side and lens. `shift` places the columns on the left (-1) or on the right (1). `target` is the element where the pieces end up.
 */
export async function createDataWall(canvas, { state, target, accent }) {
  const family = getComputedStyle(canvas).fontFamily.split(",")[0];
  await document.fonts.load(`500 40px ${family}`).catch(() => []);
  const ruler = document.createElement("canvas").getContext("2d");
  ruler.font = `500 100px ${family}`;
  const { pieces, total } = buildPieces(ruler.measureText("0").width / 100);
  const atlas = buildAtlas(new Map(pieces.map((p) => [p.text, p.width])), family);

  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor("#000");
  const plane = new PlaneGeometry(1, 1), geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.attributes.position = plane.attributes.position;
  geometry.attributes.uv = plane.attributes.uv;
  const attribute = (name, size, read) => geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(pieces.flatMap(read)), size));
  attribute("area", 4, (p) => atlas.area(p.text));
  attribute("size", 2, (p) => [p.width, ROW / FONT_SIZE]);
  attribute("wall", 2, (p) => p.wall);
  attribute("column", 2, (p) => p.column);
  attribute("rule", 2, (p) => p.rule);
  attribute("traits", 4, (p) => [p.kind, p.field, p.delay, p.seed]);
  attribute("fades", 2, (p) => p.fades);
  const uniform = (value) => ({ value });
  const uniforms = {
    uAtlas: uniform(atlas.texture), uAccent: uniform(new Color(accent)), uIntro: uniform(0), uNames: uniform(0), uColumns: uniform(0), uRules: uniform(0),
    uFocus: uniform(0), uPack: uniform(0), uTime: uniform(0), uLens: uniform(0), uDepth: uniform(1), uWide: uniform(1), uMouse: uniform(new Vector2(999, 999)), uTarget: uniform(new Vector2()),
  };
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new Scene(), group = new Group(), camera = new PerspectiveCamera(38, 1, 0.1, 2000);
  group.add(mesh);
  scene.add(group);

  const view = { width: 1, height: 1 }, pointer = { x: 0, y: 0 }, ground = new Plane(), ray = new Raycaster(), hit = new Vector3();
  const mix = (a, b, t) => a + (b - a) * t;
  let drawn;
  const draw = (time) => {
    const { width, height } = view, wide = width > 820;
    const frame = [width, height, ...Object.values(state), pointer.x, pointer.y, state.side < 1 && time].join();
    if (frame === drawn) return;
    drawn = frame;
    const wallSize = Math.min(Math.max(width / 60, 12), 30);
    const columnSize = Math.min((width * (wide ? 0.4 : 0.88)) / total, height / 17);
    const em = mix(wallSize, columnSize, state.side), across = width / em, down = height / em;
    camera.position.z = down / 2 / Math.tan((camera.fov * Math.PI) / 360);
    uniforms.uDepth.value = camera.position.z;
    uniforms.uWide.value = Number(wide);
    const drift = Math.min(time, 90) * 0.22 * (1 - state.side), sway = Math.sin(time * 0.6) * 0.02 * (1 - state.side);
    group.rotation.set(mix(-0.62, 0, state.flat) + pointer.y * 0.05, mix(0.1, -0.2 * state.shift * (1 - state.pack), state.side) + pointer.x * 0.07 + sway, mix(-0.16, 0, state.flat));
    group.position.set(state.shift * across * (wide ? 0.235 : 0), mix(drift - 6, down / 2 - (wide ? 5 : 218 / em), state.side), mix(-6, 0, state.flat));
    for (const name of ["Intro", "Names", "Columns", "Rules", "Focus", "Pack", "Lens"]) uniforms[`u${name}`].value = state[name.toLowerCase()];
    uniforms.uTime.value = time;
    group.updateMatrixWorld();
    camera.updateMatrixWorld();
    ray.setFromCamera(pointer.ndc ?? new Vector2(9, 9), camera);
    ground.setFromNormalAndCoplanarPoint(new Vector3(0, 0, 1).applyQuaternion(group.quaternion), group.position);
    if (ray.ray.intersectPlane(ground, hit)) { group.worldToLocal(hit); uniforms.uMouse.value.lerp(hit, 0.12); }
    if (state.pack > 0) {
      const box = target.getBoundingClientRect(), stage = canvas.getBoundingClientRect();
      hit.set((box.left + box.width / 2 - stage.left - width / 2) / em, -(box.top + box.height / 2 - stage.top - height / 2) / em, 0);
      group.worldToLocal(hit);
      uniforms.uTarget.value.set(hit.x, hit.y);
    }
    renderer.render(scene, camera);
  };
  const size = new ResizeObserver(([{ contentRect: { width, height } }]) => {
    if (!width || !height) return;
    Object.assign(view, { width, height });
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    draw(gsap.ticker.time);
  });
  size.observe(canvas);
  const sight = new IntersectionObserver(([{ isIntersecting }]) => {
    gsap.ticker.remove(draw);
    if (isIntersecting && !state.still) gsap.ticker.add(draw);
  });
  sight.observe(canvas);
  const tiltX = gsap.quickTo(pointer, "x", { duration: 0.9, ease: "power3.out" }), tiltY = gsap.quickTo(pointer, "y", { duration: 0.9, ease: "power3.out" });
  const follow = (event) => {
    if (event.pointerType !== "mouse") return;
    const x = (event.clientX / innerWidth) * 2 - 1, y = (event.clientY / innerHeight) * 2 - 1;
    pointer.ndc = new Vector2(x, -y);
    tiltX(x);
    tiltY(y);
  };
  addEventListener("pointermove", follow, { passive: true });

  return () => {
    gsap.killTweensOf(pointer);
    gsap.ticker.remove(draw);
    removeEventListener("pointermove", follow);
    size.disconnect();
    sight.disconnect();
    geometry.dispose();
    material.dispose();
    atlas.texture.dispose();
    renderer.dispose();
  };
}
