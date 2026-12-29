/**
 * The stone behind the whole site: one slice of agate, drawn by a small shader.
 *
 * Its bands wrap around an "eye", a round [data-eye] element on the current
 * screen that holds the ASCII specimen. Changing screen moves the eye, and the
 * bands flow after it. Bright bands stay close to the eye; everything further
 * out is dark malachite, so text can sit on it without a panel.
 *
 * Every screen is cut from the same rock, but through different minerals: see
 * SLICES. The colours blend as the eye travels. A slice can also hold a photo,
 * which fills the eye right up to its uneven edge.
 *
 * Without WebGL the canvas is hidden and .stone in styles.css draws plain rings.
 */

const VERT = `attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;

const FRAG = `
#extension GL_OES_standard_derivatives : enable
precision highp float;
uniform vec2 uRes;
uniform vec3 uEye;   // centre x, y and radius, in canvas pixels
uniform float uFlow; // slow third dimension of the noise
uniform vec3 uC[10];  // the slice, in the order SLICES lists it
uniform sampler2D uPhoto;
uniform float uShow;  // how much of the photo is showing

vec3 hash(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx) * 2. - 1.;
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.);
  #define G(o) dot(hash(i + o), f - o)
  return mix(
    mix(mix(G(vec3(0,0,0)), G(vec3(1,0,0)), u.x), mix(G(vec3(0,1,0)), G(vec3(1,1,0)), u.x), u.y),
    mix(mix(G(vec3(0,0,1)), G(vec3(1,0,1)), u.x), mix(G(vec3(0,1,1)), G(vec3(1,1,1)), u.x), u.y), u.z);
}

float v, w;
float past(float at) { return smoothstep(at - w, at + w, v); }

void main() {
  vec2 p = (vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uEye.xy) / uEye.z;
  float d = length(p);

  // circular at the eye, looser and more folded the further out it goes
  float loose = smoothstep(.95, 2.3, d);
  float big = noise(vec3(p * .55, uFlow));
  float mid = noise(vec3(p * 1.25 + 7., uFlow * 1.3));
  float fine = noise(vec3(p * 5. + 3., uFlow));
  v = d + big * mix(.14, 1.7, loose) + mid * mix(.12, .55, loose) + fine * .018;
  // bands swell and pinch as they go round, the way they do in cut stone
  v = 1. + (v - 1.) / (1. + .85 * noise(vec3(p * .9 + 21., uFlow * .8)));
  // Text legibility depends on this: no bright band may reach past about 1.6 radii,
  // however the noise falls. Where it would, the bands fold back into the dark.
  float least = min(.9 * d + .09, 1.62);
  if (v < least) v = least + (least - v) * .6 * smoothstep(1.5, 1.9, d);
  w = fwidth(v) * .8 + .0015;

  vec3 night = vec3(.031, .125, .118);
  vec3 malachite = vec3(.075, .290, .255);
  vec3 verdigris = vec3(.390, .610, .515);
  vec3 bark = vec3(.120, .050, .050);

  float grain = noise(vec3(v * 26., big * 3., 2.)) + .5 * noise(vec3(v * 70., mid * 2., 5.));

  vec3 c = mix(uC[0] * .6, uC[0], smoothstep(.2, 1., d));
  if (uShow > 0.) {
    // the box is a little wider than the eye, so the photo reaches every bulge in the edge;
    // it is 3:4, and a larger 1.62 shows a lower part of the photo
    vec3 photo = texture2D(uPhoto, vec2(.5 + p.x / 2.44, (p.y + 1.62) / 3.253)).rgb;
    photo *= 1. - .45 * smoothstep(.9, 1.02, v);
    c = mix(c, photo, uShow);
  }
  c = mix(c, uC[1], past(1.02));
  c = mix(c, mix(uC[2], uC[3], smoothstep(1.09, 1.21, v)), past(1.075));
  c = mix(c, bark, past(1.215));
  c = mix(c, uC[4], past(1.228));
  c = mix(c, uC[5], past(1.285));
  c = mix(c, bark, past(1.345));
  c = mix(c, uC[6], past(1.355));
  c = mix(c, uC[7], past(1.42));
  c = mix(c, uC[6] * .7, past(1.475) - past(1.492));
  c *= 1. + grain * .34 * past(1.03) * (1. - past(1.55) * .5);

  // the quiet part: malachite strata sinking into the dark
  float t = max(v - 1.52, 0.);
  float strata = .5 + .5 * noise(vec3(v * 3.1, 0., 9.)) * 2.;
  strata = clamp(strata + .22 * noise(vec3(v * 13., 1., 4.)), 0., 1.);
  float glow = .34 + .5 * exp(-t * 1.1);
  vec3 deep = mix(night, malachite, strata * glow);
  // stains of two other minerals drift through the dark
  float stain = noise(vec3(p * .34 + 40., uFlow * .6));
  float lit = .45 + .75 * strata;
  deep = mix(deep, uC[8] * lit, .85 * smoothstep(.02, .32, stain));
  deep = mix(deep, uC[9] * lit, .85 * smoothstep(.02, .32, -stain));
  float vein = abs(fract(v * 1.35) - .5);
  float near = 1. - .75 * smoothstep(4., 8., d); // a small eye packs the far bands tight
  deep += verdigris * .16 * glow * near * smoothstep(.02 + w, .0, vein);
  // a bright thread, only near the eye so it stays out from under the text
  float thread = abs(v - 2.62);
  deep = mix(deep, uC[2], .42 * (1. - smoothstep(1.7, 2.5, d)) * smoothstep(.02 + w, .006, thread));
  c = mix(c, deep, past(1.52));

  c += (hash(vec3(gl_FragCoord.xy, 1.)).x) * .008;
  gl_FragColor = vec4(c, 1.);
}`;

/* the minerals */
const M = {
  merlot: 0x2d0a12,
  wine: 0x73262b,
  crimson: 0xb3202c,
  ember: 0xd9461c,
  coral: 0xe8735a,
  amber: 0xe89925,
  honey: 0xc46b14,
  bone: 0xecdec1,
  olive: 0x919b4c,
  moss: 0x56662a,
  verdigris: 0x639b83,
  malachite: 0x164f48,
  placid: 0x8cadd3,
  iris: 0x5d78d6,
  cobalt: 0x2242a4,
  midnight: 0x0d1838,
  // kept very dark: these run behind text
  duskWine: 0x3a1119,
  duskBlue: 0x12274f,
  duskOlive: 0x2b3414,
} as const;

/** eye, rim, broad band (inner, outer), second band, pale band, outer band, last band, two stains */
export const SLICES = {
  home: [M.merlot, M.ember, M.amber, M.honey, M.crimson, M.bone, M.placid, M.cobalt, M.duskBlue, M.duskWine],
  projects: [M.midnight, M.amber, M.cobalt, M.iris, M.placid, M.bone, M.ember, M.wine, M.duskWine, M.duskBlue],
  research: [M.merlot, M.amber, M.olive, M.moss, M.amber, M.bone, M.verdigris, M.malachite, M.duskOlive, M.duskBlue],
  experience: [M.midnight, M.coral, M.crimson, M.wine, M.ember, M.amber, M.bone, M.cobalt, M.duskWine, M.duskOlive],
  skills: [M.midnight, M.ember, M.amber, M.honey, M.olive, M.bone, M.iris, M.cobalt, M.duskBlue, M.duskOlive],
  about: [M.merlot, M.amber, M.wine, M.crimson, M.coral, M.bone, M.olive, M.moss, M.duskOlive, M.duskWine],
  contact: [M.merlot, M.coral, M.placid, M.iris, M.cobalt, M.bone, M.amber, M.ember, M.duskWine, M.duskBlue],
} satisfies Record<string, number[]>;
export type Slice = keyof typeof SLICES;

const channels = (slice: Slice) =>
  Float32Array.from(SLICES[slice].flatMap((c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255].map((v) => v / 255)));

/** most pixels to shade per frame; larger windows render a little soft */
const MAX_PIXELS = 1_700_000;
const TRAVEL_MS = 1500;
const DRIFT_FRAME_MS = 1000 / 30;

interface Eye {
  x: number;
  y: number;
  r: number;
}

export class Agate {
  private gl: WebGLRenderingContext | null;
  private uni: Record<string, WebGLUniformLocation | null> = {};
  private scale = 1;
  /** drops on machines that can't keep up */
  private quality = 1;
  private slow = 0;

  private el: HTMLElement | null = null;
  private eye: Eye = { x: 0, y: 0, r: 1 };
  /** where the eye was, relative to where it is going; shrinks to zero */
  private from: Eye = { x: 0, y: 0, r: 0 };
  private leftAt = -Infinity;

  private texture: WebGLTexture | null = null;
  private flow = 0;
  private flowTo = 0;
  private drifting = false;
  private wantsDrift = false;
  private colour = channels('home');
  private colourTo = this.colour;
  private photo: HTMLImageElement | null = null;
  private show = 0;
  private raf = 0;
  private last = 0;

  constructor(
    private host: HTMLElement,
    private canvas: HTMLCanvasElement,
    private still: boolean,
  ) {
    this.gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (this.gl && !this.setup(this.gl)) this.gl = null;
    if (!this.gl) host.classList.add('no-gl');
    canvas.addEventListener('webglcontextlost', () => {
      this.gl = null;
      host.classList.add('no-gl');
      this.wake();
    });
    addEventListener('resize', () => this.resize());
    // screens scroll inside themselves, so listen on the way down
    addEventListener('scroll', () => this.wake(), { passive: true, capture: true });
    this.resize();
  }

  /** send the stone to a new eye; drift keeps the bands slowly moving there */
  moveTo(el: HTMLElement | null, slice: Slice, drift: boolean) {
    const first = this.el === null && this.leftAt === -Infinity;
    const was = this.current(performance.now());
    this.el = el;
    this.measure();
    this.wantsDrift = drift;
    this.drifting = drift && !this.still;
    this.colourTo = channels(slice);
    this.setPhoto(el?.querySelector<HTMLImageElement>('img[data-in-stone]') ?? null);
    if (first || this.still) {
      this.leftAt = 0;
      this.colour = this.colourTo;
      this.from = { x: 0, y: 0, r: 0 };
    } else {
      this.from = { x: was.x - this.eye.x, y: was.y - this.eye.y, r: was.r - this.eye.r };
      this.leftAt = performance.now();
      this.flowTo += 0.5;
    }
    this.wake();
  }

  /** a small ripple into another slice, for when a menu choice changes */
  stir(slice: Slice) {
    this.colourTo = channels(slice);
    if (this.still) this.colour = this.colourTo;
    else this.flowTo += 0.16;
    this.wake();
  }

  setStill(still: boolean) {
    this.still = still;
    this.drifting = this.wantsDrift && !still;
    if (still) {
      this.flowTo = this.flow;
      this.leftAt = 0;
      this.colour = this.colourTo;
    }
    this.wake();
  }

  /** the <img> stays in the page for screen readers; the stone paints over it */
  private setPhoto(img: HTMLImageElement | null) {
    this.photo = null;
    this.show = 0;
    if (!img || !this.gl) return;
    const use = () => {
      const { gl } = this;
      if (!gl || !this.el?.contains(img)) return;
      // shrink it first: textures have no smoothing of their own when drawn small
      const c = document.createElement('canvas');
      c.width = 720;
      c.height = 960;
      const g = c.getContext('2d')!;
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c);
      this.photo = img;
      this.wake();
    };
    if (img.complete && img.naturalWidth) use();
    else img.addEventListener('load', use, { once: true });
  }

  private setup(gl: WebGLRenderingContext) {
    if (!gl.getExtension('OES_standard_derivatives')) return false;
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.warn('agate shader:', gl.getShaderInfoLog(s));
        return false;
      }
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(prog, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    for (const n of ['uRes', 'uEye', 'uFlow', 'uC', 'uPhoto', 'uShow']) this.uni[n] = gl.getUniformLocation(prog, n);
    return true;
  }

  private resize() {
    const W = innerWidth;
    const H = innerHeight;
    this.scale = Math.min(devicePixelRatio || 1, 1.5, Math.sqrt(MAX_PIXELS / (W * H))) * this.quality;
    this.canvas.width = Math.round(W * this.scale);
    this.canvas.height = Math.round(H * this.scale);
    this.gl?.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.wake();
  }

  private measure() {
    const b = this.el?.getBoundingClientRect();
    if (b && b.width) {
      this.eye = { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 };
      return;
    }
    // no eye on this layout: the stone peeks in at the top corner and scrolls away with the text
    const scrolled = this.el?.closest('[data-screen]')?.scrollTop ?? 0;
    const W = innerWidth;
    const H = innerHeight;
    this.eye =
      W <= 640 || H <= 500
        ? { x: W * 1.03, y: -scrolled, r: Math.min(W, H) * 0.13 } // phones: smaller, so it stays off the text
        : { x: W * 1.08, y: H * 0.06 - scrolled, r: Math.min(W, H) * 0.2 };
  }

  private current(now: number): Eye {
    const p = Math.min(1, (now - this.leftAt) / TRAVEL_MS);
    const k = Math.pow(1 - p, 4);
    return { x: this.eye.x + this.from.x * k, y: this.eye.y + this.from.y * k, r: this.eye.r + this.from.r * k };
  }

  private wake() {
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.raf = 0;
    const travelling = now - this.leftAt < TRAVEL_MS || Math.abs(this.flowTo - this.flow) > 0.002 || (this.photo !== null && this.show < 1);
    if (!travelling && this.drifting && now - this.last < DRIFT_FRAME_MS - 2) {
      this.wake();
      return;
    }
    const dt = Math.min(0.1, (now - this.last) / 1000);
    // ten late frames in a row: render fewer pixels (long gaps are just a hidden tab)
    this.slow = dt > (travelling ? 0.026 : 0.048) && dt < 0.1 ? this.slow + 1 : 0;
    if (this.slow > 10 && this.quality > 0.4) {
      this.quality *= 0.7;
      this.slow = 0;
      this.resize();
    }
    this.last = now;
    if (this.drifting) this.flowTo += dt * 0.022;
    this.flow += (this.flowTo - this.flow) * (1 - Math.exp(-dt * 2.6));
    if (this.photo) this.show = this.still ? 1 : Math.min(1, this.show + dt * 2.5);
    if (this.colour !== this.colourTo) {
      const k = 1 - Math.exp(-dt * 4);
      const next = this.colour.map((c, i) => c + (this.colourTo[i] - c) * k);
      this.colour = travelling ? next : this.colourTo;
    }

    this.measure();
    this.draw(this.current(now));
    if (travelling || this.drifting) this.wake();
  };

  private draw(e: Eye) {
    const { gl, scale } = this;
    if (!gl) {
      this.host.style.setProperty('--ex', `${e.x}px`);
      this.host.style.setProperty('--ey', `${e.y}px`);
      this.host.style.setProperty('--er', `${e.r}px`);
      return;
    }
    gl.uniform2f(this.uni.uRes, this.canvas.width, this.canvas.height);
    gl.uniform3f(this.uni.uEye, e.x * scale, e.y * scale, e.r * scale);
    gl.uniform1f(this.uni.uFlow, this.flow + 4.2);
    gl.uniform3fv(this.uni.uC, this.colour);
    gl.uniform1i(this.uni.uPhoto, 0);
    gl.uniform1f(this.uni.uShow, this.show);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
