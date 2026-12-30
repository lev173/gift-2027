const QUAD_VS = `#version 300 es
layout(location=0) in vec2 aPos;
out vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const SIM_FS = `#version 300 es
precision highp float;
in vec2 vUv;
layout(location=0) out vec4 outPos;
layout(location=1) out vec4 outVel;

uniform sampler2D uPos;
uniform sampler2D uVel;
uniform sampler2D uTarget;
uniform float uTime;
uniform float uDt;
uniform int uMode;
uniform vec2 uTilt;
uniform vec2 uPointer;
uniform float uPointerActive;
uniform float uImpulse;

vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx) * 2.0 - 1.0;
}

vec3 curlNoise(vec3 p) {
  const float e = 0.12;
  vec3 dx = vec3(e, 0.0, 0.0), dy = vec3(0.0, e, 0.0), dz = vec3(0.0, 0.0, e);
  float x = (hash33(p + dy).z - hash33(p - dy).z) - (hash33(p + dz).y - hash33(p - dz).y);
  float y = (hash33(p + dz).x - hash33(p - dz).x) - (hash33(p + dx).z - hash33(p - dx).z);
  float z = (hash33(p + dx).y - hash33(p - dx).y) - (hash33(p + dy).x - hash33(p - dy).x);
  return normalize(vec3(x, y, z) + 1e-5);
}

void main() {
  vec4 posData = texture(uPos, vUv);
  vec4 velData = texture(uVel, vUv);
  vec3 pos = posData.xyz;
  vec3 vel = velData.xyz;

  vec3 force = curlNoise(pos * 0.65 + vec3(0.0, 0.0, uTime * 0.14)) * (uMode == 4 ? 2.4 : 0.72);
  force.xy += uTilt * 1.15;

  if (uPointerActive > 0.5) {
    vec3 toP = vec3(uPointer, 0.0) - pos;
    float d = length(toP) + 0.08;
    if (d < 1.1) {
      vec3 tang = normalize(cross(toP, vec3(0.0, 0.0, 1.0)));
      force += (normalize(toP) * 1.4 + tang * 1.9) * (1.0 - d / 1.1);
    }
  }

  if (uImpulse > 0.01) {
    force += normalize(pos + vec3(1e-4)) * uImpulse * 3.6;
  }

  if (uMode != 0 && uMode != 4) {
    vec3 target = texture(uTarget, vUv).xyz;
    if (uMode == 6) target.xy *= 1.0 + 0.065 * sin(uTime * 5.2);
    target.xy += uTilt * 0.14;
    force += (target - pos) * 6.8 - vel * 1.6;
    vel *= 0.90;
  } else {
    float r = length(pos);
    if (r > 1.85) force -= normalize(pos) * (r - 1.85) * 2.2;
    vel *= 0.968;
  }

  vel += force * uDt;
  pos += vel * uDt;
  outPos = vec4(pos, posData.w);
  outVel = vec4(vel, velData.w);
}`;

const RENDER_VS = `#version 300 es
layout(location=0) in vec2 aIdUv;
uniform sampler2D uPos;
uniform sampler2D uVel;
uniform float uTime;
uniform float uAspect;
uniform vec2 uTilt;
uniform int uMode;
out vec3 vColor;
out float vAlpha;

void main() {
  vec4 p = texture(uPos, aIdUv);
  vec4 v = texture(uVel, aIdUv);
  float speed = clamp(length(v.xyz), 0.0, 3.0);

  float yaw = uTilt.x * 0.45 + sin(uTime * 0.25) * 0.08;
  float pitch = -uTilt.y * 0.35;
  mat3 ry = mat3(cos(yaw), 0.0, sin(yaw), 0.0, 1.0, 0.0, -sin(yaw), 0.0, cos(yaw));
  mat3 rx = mat3(1.0, 0.0, 0.0, 0.0, cos(pitch), -sin(pitch), 0.0, sin(pitch), cos(pitch));
  vec3 pos = rx * ry * p.xyz;

  float persp = 1.0 / max(pos.z + 2.55, 0.45);
  vec2 clip = pos.xy * persp * vec2(1.0 / max(uAspect, 0.5), 1.0);
  if (uMode == 6) clip.y += 0.14;

  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = clamp((1.5 + speed * 1.4) * persp * 2.3, 1.1, 7.5);

  vec3 cViolet = vec3(0.76, 0.46, 1.0);
  vec3 cCyan = vec3(0.24, 0.78, 0.99);
  vec3 cPink = vec3(0.98, 0.42, 0.73);
  vColor = mix(mix(cViolet, cCyan, fract(p.w * 1.7 + speed * 0.15)), cPink, smoothstep(0.4, 2.2, speed));
  vAlpha = clamp(0.32 + speed * 0.34, 0.25, 0.95);
}`;

const RENDER_FS = `#version 300 es
precision highp float;
in vec3 vColor;
in float vAlpha;
out vec4 fragColor;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r2 = dot(d, d);
  if (r2 > 0.25) discard;
  float core = exp(-r2 * 26.0);
  float halo = exp(-r2 * 8.0) * 0.55;
  fragColor = vec4(vColor * (core * 1.6 + halo), (core + halo) * vAlpha);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 fragColor;
void main() {
  float w[5] = float[](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  vec3 sum = texture(uTex, vUv).rgb * w[0];
  for (int i = 1; i < 5; i++) {
    vec2 off = uDir * float(i);
    sum += texture(uTex, vUv + off).rgb * w[i] + texture(uTex, vUv - off).rgb * w[i];
  }
  fragColor = vec4(sum, 1.0);
}`;

const COMP_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
out vec4 fragColor;
void main() {
  vec2 c = vUv - 0.5;
  float dist = length(c);
  vec2 ca = c * dist * 0.012;
  vec3 col = vec3(texture(uScene, vUv + ca).r, texture(uScene, vUv).g, texture(uScene, vUv - ca).b);
  col += texture(uBloom, vUv).rgb * 0.95;
  vec3 bg = mix(vec3(0.015, 0.012, 0.035), vec3(0.055, 0.024, 0.095), smoothstep(0.9, 0.0, dist));
  col += bg * (1.0 - clamp(length(col), 0.0, 1.0));
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col *= smoothstep(1.05, 0.35, dist);
  fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}`;

interface SimRT {
  pos: WebGLTexture;
  vel: WebGLTexture;
  fbo: WebGLFramebuffer;
}

interface ColorRT {
  tex: WebGLTexture;
  fbo: WebGLFramebuffer;
}

export class GPGPUPipeline {
  private gl: WebGL2RenderingContext;
  private simSize = 144; // 20,736 частиц — баланс для iPhone
  private count: number;
  private simProg: WebGLProgram;
  private renderProg: WebGLProgram;
  private blurProg: WebGLProgram;
  private compProg: WebGLProgram;
  private quadVao: WebGLVertexArrayObject;
  private ptVao: WebGLVertexArrayObject;
  private simA: SimRT;
  private simB: SimRT;
  private targetTex: WebGLTexture;
  private sceneRT!: ColorRT;
  private bloomA!: ColorRT;
  private bloomB!: ColorRT;
  private bw = 1;
  private bh = 1;
  private internalFmt: number;

  mode = 0;
  impulse = 0;
  pointer = { x: 0, y: 0, active: 0 };

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    this.count = this.simSize * this.simSize;

    const hasFloat = Boolean(gl.getExtension('EXT_color_buffer_float'));
    this.internalFmt = hasFloat ? gl.RGBA32F : gl.RGBA16F;

    this.simProg = this.link(QUAD_VS, SIM_FS);
    this.renderProg = this.link(RENDER_VS, RENDER_FS);
    this.blurProg = this.link(QUAD_VS, BLUR_FS);
    this.compProg = this.link(QUAD_VS, COMP_FS);

    this.quadVao = this.makeQuadVao();
    this.ptVao = this.makePointVao();

    const initPos = new Float32Array(this.count * 4);
    for (let i = 0; i < this.count; i++) {
      const r = Math.cbrt(Math.random()) * 1.35;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      initPos[i * 4] = r * Math.sin(ph) * Math.cos(th);
      initPos[i * 4 + 1] = r * Math.sin(ph) * Math.sin(th);
      initPos[i * 4 + 2] = r * Math.cos(ph);
      initPos[i * 4 + 3] = Math.random();
    }

    this.simA = this.makeSimRT(initPos);
    this.simB = this.makeSimRT(initPos);
    this.targetTex = this.makeFloatTex(initPos);
    this.resize();
  }

  private compile(type: number, src: string): WebGLShader {
    const s = this.gl.createShader(type)!;
    this.gl.shaderSource(s, src);
    this.gl.compileShader(s);
    if (!this.gl.getShaderParameter(s, this.gl.COMPILE_STATUS)) {
      throw new Error(this.gl.getShaderInfoLog(s) || 'Shader error');
    }
    return s;
  }

  private link(vs: string, fs: string): WebGLProgram {
    const p = this.gl.createProgram()!;
    this.gl.attachShader(p, this.compile(this.gl.VERTEX_SHADER, vs));
    this.gl.attachShader(p, this.compile(this.gl.FRAGMENT_SHADER, fs));
    this.gl.linkProgram(p);
    return p;
  }

  private makeQuadVao(): WebGLVertexArrayObject {
    const gl = this.gl;
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return vao;
  }

  private makePointVao(): WebGLVertexArrayObject {
    const gl = this.gl;
    const data = new Float32Array(this.count * 2);
    for (let y = 0; y < this.simSize; y++) {
      for (let x = 0; x < this.simSize; x++) {
        const idx = (y * this.simSize + x) * 2;
        data[idx] = (x + 0.5) / this.simSize;
        data[idx + 1] = (y + 0.5) / this.simSize;
      }
    }
    const vao = gl.createVertexArray()!;
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return vao;
  }

  private makeFloatTex(data: Float32Array): WebGLTexture {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, this.internalFmt, this.simSize, this.simSize, 0, gl.RGBA, gl.FLOAT, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  private makeSimRT(data: Float32Array): SimRT {
    const gl = this.gl;
    const pos = this.makeFloatTex(data);
    const vel = this.makeFloatTex(new Float32Array(this.count * 4));
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pos, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, vel, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    return { pos, vel, fbo };
  }

  private makeColorRT(w: number, h: number): ColorRT {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo };
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.bw = Math.max(1, Math.floor(this.canvas.width * 0.5));
    this.bh = Math.max(1, Math.floor(this.canvas.height * 0.5));
    this.sceneRT = this.makeColorRT(this.canvas.width, this.canvas.height);
    this.bloomA = this.makeColorRT(this.bw, this.bh);
    this.bloomB = this.makeColorRT(this.bw, this.bh);
  }

  setTextTarget(text: string, fontSize: number): void {
    const off = document.createElement('canvas');
    off.width = 512;
    off.height = 256;
    const o = off.getContext('2d')!;
    o.fillStyle = '#000';
    o.fillRect(0, 0, 512, 256);
    o.fillStyle = '#fff';
    o.textAlign = 'center';
    o.textBaseline = 'middle';
    o.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
    o.fillText(text, 256, 134);
    const data = o.getImageData(0, 0, 512, 256).data;
    const pts: Array<[number, number, number]> = [];
    for (let y = 0; y < 256; y += 3) {
      for (let x = 0; x < 512; x += 3) {
        if (data[(y * 512 + x) * 4] > 140) {
          pts.push([(x - 256) / 145, (128 - y) / 115, (Math.random() - 0.5) * 0.16]);
        }
      }
    }
    this.uploadPoints(pts.length ? pts : [[0, 0, 0]]);
  }

  setHeartTarget(): void {
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i < 4096; i++) {
      const t = (i / 4096) * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3) * 0.056;
      const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.056;
      pts.push([x, y + 0.12, (Math.random() - 0.5) * 0.36]);
    }
    this.uploadPoints(pts);
  }

  private uploadPoints(pts: Array<[number, number, number]>): void {
    const buf = new Float32Array(this.count * 4);
    for (let i = 0; i < this.count; i++) {
      const p = pts[i % pts.length];
      buf[i * 4] = p[0];
      buf[i * 4 + 1] = p[1];
      buf[i * 4 + 2] = p[2];
      buf[i * 4 + 3] = 1;
    }
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.targetTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.simSize, this.simSize, gl.RGBA, gl.FLOAT, buf);
  }

  render(t: number, dt: number, tiltX: number, tiltY: number): void {
    const gl = this.gl;
    this.impulse *= 0.94;

    // 1. GPGPU sim
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.simB.fbo);
    gl.viewport(0, 0, this.simSize, this.simSize);
    gl.useProgram(this.simProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.simA.pos);
    gl.uniform1i(gl.getUniformLocation(this.simProg, 'uPos'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.simA.vel);
    gl.uniform1i(gl.getUniformLocation(this.simProg, 'uVel'), 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.targetTex);
    gl.uniform1i(gl.getUniformLocation(this.simProg, 'uTarget'), 2);
    gl.uniform1f(gl.getUniformLocation(this.simProg, 'uTime'), t);
    gl.uniform1f(gl.getUniformLocation(this.simProg, 'uDt'), dt);
    gl.uniform1i(gl.getUniformLocation(this.simProg, 'uMode'), this.mode);
    gl.uniform2f(gl.getUniformLocation(this.simProg, 'uTilt'), tiltX, tiltY);
    gl.uniform2f(gl.getUniformLocation(this.simProg, 'uPointer'), this.pointer.x, this.pointer.y);
    gl.uniform1f(gl.getUniformLocation(this.simProg, 'uPointerActive'), this.pointer.active);
    gl.uniform1f(gl.getUniformLocation(this.simProg, 'uImpulse'), this.impulse);
    gl.bindVertexArray(this.quadVao);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 2. Render particles
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneRT.fbo);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.useProgram(this.renderProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.simB.pos);
    gl.uniform1i(gl.getUniformLocation(this.renderProg, 'uPos'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.simB.vel);
    gl.uniform1i(gl.getUniformLocation(this.renderProg, 'uVel'), 1);
    gl.uniform1f(gl.getUniformLocation(this.renderProg, 'uTime'), t);
    gl.uniform1f(gl.getUniformLocation(this.renderProg, 'uAspect'), this.canvas.width / Math.max(1, this.canvas.height));
    gl.uniform2f(gl.getUniformLocation(this.renderProg, 'uTilt'), tiltX, tiltY);
    gl.uniform1i(gl.getUniformLocation(this.renderProg, 'uMode'), this.mode);
    gl.bindVertexArray(this.ptVao);
    gl.drawArrays(gl.POINTS, 0, this.count);
    gl.disable(gl.BLEND);

    // 3. Bloom H + V
    gl.useProgram(this.blurProg);
    gl.bindVertexArray(this.quadVao);
    gl.viewport(0, 0, this.bw, this.bh);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneRT.tex);
    gl.uniform1i(gl.getUniformLocation(this.blurProg, 'uTex'), 0);
    gl.uniform2f(gl.getUniformLocation(this.blurProg, 'uDir'), 1 / this.bw, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB.fbo);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.bloomA.tex);
    gl.uniform2f(gl.getUniformLocation(this.blurProg, 'uDir'), 0, 1 / this.bh);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 4. Composite
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.compProg);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneRT.tex);
    gl.uniform1i(gl.getUniformLocation(this.compProg, 'uScene'), 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.bloomB.tex);
    gl.uniform1i(gl.getUniformLocation(this.compProg, 'uBloom'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    const tmp = this.simA;
    this.simA = this.simB;
    this.simB = tmp;
  }
}