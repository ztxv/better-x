/**
 * A small photo studio in WebGL: slabs of glass with machined edges, softboxes, a polished black
 * floor and a camera with a real lens. Each frame is the average of many exposures, each taken
 * from a slightly different point of the lens and moment of the shutter, which is what gives the
 * depth of field and the motion blur.
 *
 * One unit is 100 pixels of the extension's page. Slabs face +z; y is up.
 */
(() => {
  const V = {
    add: (a, b) => a.map((x, i) => x + b[i]),
    sub: (a, b) => a.map((x, i) => x - b[i]),
    mul: (a, k) => a.map((x) => x * k),
    dot: (a, b) => a.reduce((s, x, i) => s + x * b[i], 0),
    cross: (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ],
    unit: (a) => V.mul(a, 1 / Math.hypot(...a)),
  };
  const M = {
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++)
        for (let r = 0; r < 4; r++)
          for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
      return o;
    },
    /** Place, then turn about y, x and z (degrees), then scale. */
    place([x, y, z], [rx, ry, rz] = [0, 0, 0], s = 1) {
      const [a, b, c] = [rx, ry, rz].map((d) => (d * Math.PI) / 180);
      const X = [
        1,
        0,
        0,
        0,
        0,
        Math.cos(a),
        Math.sin(a),
        0,
        0,
        -Math.sin(a),
        Math.cos(a),
        0,
        0,
        0,
        0,
        1,
      ];
      const Y = [
        Math.cos(b),
        0,
        -Math.sin(b),
        0,
        0,
        1,
        0,
        0,
        Math.sin(b),
        0,
        Math.cos(b),
        0,
        0,
        0,
        0,
        1,
      ];
      const Z = [
        Math.cos(c),
        Math.sin(c),
        0,
        0,
        -Math.sin(c),
        Math.cos(c),
        0,
        0,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1,
      ];
      const T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
      return M.mul(
        T,
        M.mul(Y, M.mul(X, M.mul(Z, [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]))),
      );
    },
    point: (m, [x, y, z]) =>
      [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]),
  };
  const linear = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

  const SLAB_VS = `#version 300 es
in vec3 aPos; in vec3 aNormal; in float aKind;
uniform mat4 uModel, uView; uniform vec3 uMirror; // floor height, on, blur
uniform vec2 uWobble;
out vec3 vWorld, vNormal; out vec2 vAt; out float vKind;
void main() {
  vec4 w = uModel * vec4(aPos, 1.);
  vec3 n = mat3(uModel) * aNormal;
  if (uMirror.y > .5) { float h = w.y - uMirror.x; w.y = uMirror.x - h; n.y = -n.y; w.xz += uWobble * h * uMirror.z; }
  vWorld = w.xyz; vNormal = n; vAt = aPos.xy; vKind = aKind;
  gl_Position = uView * w;
}`;
  const SLAB_FS = `#version 300 es
precision highp float;
in vec3 vWorld, vNormal; in vec2 vAt; in float vKind;
uniform sampler2D uTex, uNext; uniform vec3 uEye, uMirror, uEdgeColor, uMetal, uTint;
uniform vec4 uCrop, uScreen, uWipe; // screen: half size, radius, on
uniform vec4 uPulse; uniform vec3 uPulseColor;
uniform float uBright, uEdge, uGloss, uSweep, uKey, uFrame; // frame: width of an open frame's sides
uniform vec4 uPlane; uniform vec2 uLens; // the camera's depth axis; focus distance, blur in pixels
out vec4 o;
float box(vec2 p, vec2 h, float s) { vec2 q = 1. - smoothstep(h - s, h + s, abs(p)); return q.x * q.y; }
vec3 studio(vec3 d) {
  vec3 c = vec3(.012) + .035 * smoothstep(-.3, 1., d.y);
  if (d.y > .04) c += 2.6 * uKey * box(d.xz / d.y - vec2(uSweep, .35), vec2(.5, 1.9), .42);
  if (d.x > .04) c += 1.5 * uKey * box(d.yz / d.x - vec2(.25, .5), vec2(1.1, .16), .14);
  if (d.x < -.04) c += 1.2 * uKey * uTint * box(d.yz / -d.x - vec2(.1, .35), vec2(1.3, .2), .16);
  if (d.y < -.04) c += .35 * uKey * uTint * box(d.xz / -d.y - vec2(0., .6), vec2(1.6, .5), .4);
  return c;
}
float rounded(vec2 p, vec2 h, float r) { vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main() {
  if (uFrame > 0. && rounded(vAt, uScreen.xy - uFrame, max(uScreen.z - uFrame, .05)) < 0.) discard;
  vec3 n = normalize(vNormal), v = normalize(uEye - vWorld);
  if (uMirror.y > .5) { v = normalize(vec3(uEye.x, 2. * uMirror.x - uEye.y, uEye.z) - vec3(vWorld.x, 2. * uMirror.x - vWorld.y, vWorld.z)); n.y = -n.y; }
  vec3 r = reflect(-v, n); float f = .04 + .96 * pow(1. - max(dot(n, v), 0.), 5.);
  vec3 c;
  if (vKind < .5) {
    vec2 uv = vec2(vAt.x / uScreen.x, -vAt.y / uScreen.y) * .5 + .5;
    uv = mix(uCrop.xy, uCrop.zw, uv);
    float d = rounded(vAt, uScreen.xy, uScreen.z), w = fwidth(d) + 1e-5;
    vec3 a = texture(uTex, uv, -.6).rgb, b = texture(uNext, uv, -.6).rgb;
    float along = (vAt.x / uScreen.x * .8 - vAt.y / uScreen.y * .35) * .5 + .5;
    float k = 1. - smoothstep(-uWipe.y, uWipe.y, along - uWipe.x);
    vec3 s = mix(a, b, k) + uTint * uWipe.z * exp(-pow((along - uWipe.x) / uWipe.y, 2.)) ;
    float q = distance(vAt, uPulse.xy);
    s += uPulseColor * uPulse.w * exp(-pow((q - uPulse.z) / (.03 + .07 * uPulse.z), 2.));
    c = s * uBright * (1. - smoothstep(-w, w, d)) + studio(r) * f * uGloss;
  } else {
    vec3 metal = studio(r) * uMetal * (.75 + .25 * f) + uMetal * .012;
    c = metal + uEdgeColor * uEdge;
  }
  if (uMirror.y > .5) { float h = uMirror.x - vWorld.y; c *= .34 * exp(-max(h, 0.) * .42); }
  o = vec4(c, min(abs(uLens.y * (1. / max(dot(uPlane.xyz, vWorld) + uPlane.w, .1) - 1. / uLens.x)), 160.));
}`;
  const GLOW_VS = `#version 300 es
in vec2 aPos; uniform mat4 uModel, uView; uniform vec2 uSize; out vec2 vAt;
void main() { vAt = aPos * uSize; gl_Position = uView * uModel * vec4(vAt, 0., 1.); }`;
  const GLOW_FS = `#version 300 es
precision highp float; in vec2 vAt; uniform vec3 uColor; uniform vec4 uBox; uniform float uMode; uniform sampler2D uTex; uniform vec2 uSize; out vec4 o;
void main() {
  if (uMode > .5) { vec4 t = texture(uTex, vAt / uSize * vec2(.5, -.5) + .5, -.6); o = vec4(t.rgb * uColor, t.a); return; }
  vec2 q = abs(vAt) - uBox.xy + uBox.z; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uBox.z;
  float e = 1. - smoothstep(.55, 1., max(abs(vAt.x) / uSize.x, abs(vAt.y) / uSize.y));
  o = vec4(uColor * exp(-max(d, 0.) / uBox.w) * e, 0.);
}`;
  const FULL_VS = `#version 300 es
in vec2 aPos; out vec2 uv; void main() { uv = aPos * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }`;
  const COPY_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uTex; uniform float uGain, uGap, uTurn; out vec4 o;
// Each exposure is softened by the gap to its neighbours on the lens, so they blend into one blur.
void main() {
  vec2 px = 1. / vec2(textureSize(uTex, 0)); vec4 here = texture(uTex, uv); float r = here.a * uGap; vec3 c = min(here.rgb, vec3(14.)); float n = 1.;
  if (r > .35) for (int i = 0; i < 9; i++) { float t = uTurn + float(i) * 2.39996; vec4 s = texture(uTex, uv + px * r * sqrt((float(i) + .6) / 9.) * vec2(cos(t), sin(t))); float w = s.a * uGap > r * .4 ? 1. : .15; c += min(s.rgb, vec3(14.)) * w; n += w; }
  o = vec4(c / n * uGain, 1.);
}`;
  const BLUR_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uTex; uniform vec2 uStep; uniform float uGain; out vec4 o;
void main() { vec3 c = vec3(0.); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture(uTex, uv + vec2(x, y) * uStep).rgb * float((2 - abs(x)) * (2 - abs(y))); o = vec4(c / 16. * uGain, 1.); }`;
  const DEVELOP_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uTex, uBloom; uniform float uSeed, uExposure; out vec4 o;
float hash(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
void main() {
  vec3 c = (texture(uTex, uv).rgb + texture(uBloom, uv).rgb * .05) * uExposure;
  c = mix(c, .72 + .28 * tanh((c - .72) / .28), step(.72, c));
  c = pow(max(c, 0.), vec3(1. / 2.2));
  float g = hash(vec3(gl_FragCoord.xy, uSeed)) + hash(vec3(gl_FragCoord.yx, uSeed + 7.)) - 1.;
  o = vec4(c + g * (.006 + .012 * c * (1. - c)), 1.);
}`;

  function studio(canvas) {
    const [W, H] = [canvas.width, canvas.height];
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
    gl.getExtension('EXT_color_buffer_float');
    gl.getExtension('EXT_color_buffer_half_float');
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

    const program = (vs, fs) => {
      const p = gl.createProgram();
      for (const [type, source] of [
        [gl.VERTEX_SHADER, vs],
        [gl.FRAGMENT_SHADER, fs],
      ]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, source);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      ['aPos', 'aNormal', 'aKind'].forEach((name, i) => gl.bindAttribLocation(p, i, name));
      gl.linkProgram(p);
      const at = {};
      return {
        use: () => gl.useProgram(p),
        u: (name) => (at[name] ??= gl.getUniformLocation(p, name)),
      };
    };
    const slab = program(SLAB_VS, SLAB_FS);
    const glow = program(GLOW_VS, GLOW_FS);
    const copy = program(FULL_VS, COPY_FS);
    const blur = program(FULL_VS, BLUR_FS);
    const develop = program(FULL_VS, DEVELOP_FS);

    const quad = gl.createVertexArray();
    gl.bindVertexArray(quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const target = (w, h, depth) => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      if (depth) {
        const rb = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
      }
      return { tex, fb, w, h };
    };
    const shot = target(W, H, true);
    const film = target(W, H);
    const halo = [1, 2, 3, 4, 5, 6].map((i) => target(W >> i, H >> i));

    /** An image or canvas as a texture. Uploaded the first time it is used. */
    const texture = (source, alpha) => {
      let tex;
      return () => {
        if (tex) return tex;
        tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE2); // not one a slab is about to be drawn with
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!alpha);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
          gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        return tex;
      };
    };

    /** A slab with rounded corners and edges, its screen `w` by `h`. */
    function makeSlab({ w, h, radius = 0.17, bezel = 0, deep = 0.1, bevel = 0.035 }) {
      const [a, b, r] = [w / 2 + bezel + bevel, h / 2 + bezel + bevel, radius + bezel + bevel];
      const data = [];
      const index = [];
      const CORNER = 14;
      const ring = (inset, z, angle, kind) => {
        const first = data.length / 7;
        for (const [cx, cy, from] of [
          [a - r, b - r, 0],
          [r - a, b - r, 1],
          [r - a, r - b, 2],
          [a - r, r - b, 3],
        ])
          for (let i = 0; i <= CORNER; i++) {
            const t = ((from + i / CORNER) * Math.PI) / 2;
            const [x, y] = [Math.cos(t), Math.sin(t)];
            const q = Math.max(r - inset, 0.001);
            data.push(
              cx + x * q,
              cy + y * q,
              z,
              x * Math.sin(angle),
              y * Math.sin(angle),
              Math.cos(angle),
              kind,
            );
          }
        return first;
      };
      const COUNT = 4 * (CORNER + 1);
      const cap = (z, side, kind) => {
        const first = ring(bevel, z, side > 0 ? 0 : Math.PI, kind);
        const middle = data.length / 7;
        data.push(0, 0, z, 0, 0, side, kind);
        for (let i = 0; i < COUNT; i++) index.push(middle, first + i, first + ((i + 1) % COUNT));
      };
      cap(deep / 2, 1, 0);
      cap(-deep / 2, -1, 1);
      const rings = [];
      for (let i = 0; i <= 6; i++) {
        const t = (i / 6) * (Math.PI / 2);
        rings.push(ring(bevel * (1 - Math.sin(t)), deep / 2 - bevel * (1 - Math.cos(t)), t, 1));
      }
      for (let i = 0; i <= 6; i++) {
        const t = Math.PI / 2 + (i / 6) * (Math.PI / 2);
        rings.push(ring(bevel * (1 - Math.sin(t)), -deep / 2 + bevel * (1 + Math.cos(t)), t, 1));
      }
      for (let k = 1; k < rings.length; k++)
        for (let i = 0; i < COUNT; i++) {
          const j = (i + 1) % COUNT;
          index.push(
            rings[k - 1] + i,
            rings[k] + i,
            rings[k - 1] + j,
            rings[k - 1] + j,
            rings[k] + i,
            rings[k] + j,
          );
        }
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      [3, 3, 1].reduce((offset, size, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, 28, offset);
        return offset + size * 4;
      }, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
      return { vao, count: index.length, half: [w / 2, h / 2], outer: [a, b, r], radius };
    }

    /** The view through a point (lx, ly) of the lens, sharp at the distance of `look`. */
    function view({ eye, look, fov = 24, lens = 0, focus, up = [0, 1, 0] }, lx, ly, jx, jy) {
      const back = V.unit(V.sub(eye, look));
      const right = V.unit(V.cross(up, back));
      const top = V.cross(back, right);
      const dist = focus ? V.dot(V.sub(eye, focus), back) : V.dot(V.sub(eye, look), back);
      const e = V.add(eye, V.add(V.mul(right, lx * lens), V.mul(top, ly * lens)));
      const cam = [
        right[0],
        top[0],
        back[0],
        0,
        right[1],
        top[1],
        back[1],
        0,
        right[2],
        top[2],
        back[2],
        0,
        -V.dot(right, e),
        -V.dot(top, e),
        -V.dot(back, e),
        1,
      ];
      const near = 0.2;
      const far = 200;
      const k = 1 / Math.tan((fov * Math.PI) / 360);
      const aspect = W / H;
      const p = new Float32Array(16);
      p[0] = k / aspect;
      p[5] = k;
      p[8] = (-lx * lens * k) / aspect / dist + jx / W;
      p[9] = (-ly * lens * k) / dist + jy / H;
      p[10] = -(far + near) / (far - near);
      p[11] = -1;
      p[14] = (-2 * far * near) / (far - near);
      return {
        matrix: M.mul(p, cam),
        eye: e,
        plane: [...V.mul(back, -1), V.dot(back, e)],
        lens: [dist, (lens * k * H) / 2],
      };
    }

    const bind = (program, name, unit, tex) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(program.u(name), unit);
    };
    function drawSlab(item, mirror) {
      const { shape, model, tex, next = tex, crop = [0, 0, 1, 1], wipe = [-1, 0.1, 0] } = item;
      gl.uniformMatrix4fv(slab.u('uModel'), false, model);
      bind(slab, 'uTex', 0, tex());
      bind(slab, 'uNext', 1, next());
      gl.uniform4f(slab.u('uCrop'), ...crop);
      gl.uniform4f(slab.u('uScreen'), ...shape.half, shape.radius, 1);
      gl.uniform4f(slab.u('uWipe'), ...wipe, 0);
      gl.uniform4f(slab.u('uPulse'), ...(item.pulse ?? [0, 0, 1, 0]));
      gl.uniform3f(slab.u('uPulseColor'), ...(item.pulseColor ?? [0.1, 0.6, 2]));
      gl.uniform3f(slab.u('uEdgeColor'), ...(item.edgeColor ?? [0, 0, 0]));
      gl.uniform3f(slab.u('uMetal'), ...(item.metal ?? [0.62, 0.63, 0.66]));
      gl.uniform1f(slab.u('uBright'), item.bright ?? 1);
      gl.uniform1f(slab.u('uEdge'), item.edge ?? 0);
      gl.uniform1f(slab.u('uGloss'), item.gloss ?? 1);
      gl.uniform1f(slab.u('uFrame'), item.frame ?? 0);
      gl.uniform3f(slab.u('uMirror'), mirror?.y ?? 0, mirror ? 1 : 0, mirror?.blur ?? 0.03);
      gl.bindVertexArray(shape.vao);
      gl.drawElements(gl.TRIANGLES, shape.count, gl.UNSIGNED_SHORT, 0);
    }
    function drawGlow(item, matrix) {
      glow.use();
      gl.uniformMatrix4fv(glow.u('uView'), false, matrix);
      gl.uniformMatrix4fv(glow.u('uModel'), false, item.model);
      gl.uniform2f(glow.u('uSize'), ...item.size);
      gl.uniform3f(glow.u('uColor'), ...item.color);
      gl.uniform1f(glow.u('uMode'), item.tex ? 1 : 0);
      bind(glow, 'uTex', 0, item.tex ? item.tex() : null); // never the picture being drawn into
      if (!item.tex) gl.uniform4f(glow.u('uBox'), ...item.box);
      gl.bindVertexArray(quad);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    /** One exposure: `scene` is what the film's shot function returned. */
    function expose(scene, lx, ly, jx, jy, wx, wy) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, shot.fb);
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const { matrix, eye, plane, lens } = view(scene.camera, lx, ly, jx, jy);
      const slabs = (mirror) => {
        slab.use();
        gl.uniformMatrix4fv(slab.u('uView'), false, matrix);
        gl.uniform3f(slab.u('uEye'), ...eye);
        gl.uniform2f(slab.u('uWobble'), wx, wy);
        gl.uniform4f(slab.u('uPlane'), ...plane);
        gl.uniform2f(slab.u('uLens'), ...lens);
        gl.uniform1f(slab.u('uSweep'), scene.sweep ?? 0);
        gl.uniform1f(slab.u('uKey'), scene.key ?? 1);
        gl.uniform3f(slab.u('uTint'), ...(scene.tint ?? [1, 1, 1]));
        for (const item of scene.slabs) drawSlab(item, mirror);
      };
      const glows = (front) => {
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        gl.depthMask(false);
        for (const item of scene.glows ?? []) if (!!item.front === front) drawGlow(item, matrix);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      };
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      if (scene.floor) {
        slabs(scene.floor);
        gl.clear(gl.DEPTH_BUFFER_BIT);
      }
      glows(false);
      slabs();
      glows(true);
      gl.disable(gl.DEPTH_TEST);
    }
    const pass = (to, program, from, set) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fb ?? null);
      gl.viewport(0, 0, to?.w ?? W, to?.h ?? H);
      program.use();
      bind(program, 'uTex', 0, from.tex);
      set?.();
      gl.bindVertexArray(quad);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    /** Low-discrepancy points, so the blur is even. */
    const spread = (i, base) => {
      let [f, r] = [1, 0];
      for (; i > 0; i = Math.floor(i / base)) r += (f /= base) * (i % base);
      return r;
    };
    /** Averages `count` exposures of `sceneAt(moment)`, moment from 0 to 1 over the open shutter. */
    function frame(sceneAt, count, seed) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, film.fb);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      let scene;
      for (let i = 0; i < count; i++) {
        scene = sceneAt((i + 0.5) / count);
        const radius = Math.sqrt(spread(i + 1, 2));
        const turn = 2 * Math.PI * spread(i + 1, 3);
        const [wa, wb] = [spread(i + 1, 5) - 0.5, spread(i + 1, 7) - 0.5];
        expose(
          scene,
          radius * Math.cos(turn),
          radius * Math.sin(turn),
          spread(i + 1, 7) * 2 - 1,
          spread(i + 1, 5) * 2 - 1,
          wa * 2,
          wb * 2,
        );
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        pass(film, copy, shot, () => {
          gl.uniform1f(copy.u('uGain'), 1 / count);
          gl.uniform1f(copy.u('uGap'), count > 1 ? 2.3 / Math.sqrt(count) : 0);
          gl.uniform1f(copy.u('uTurn'), i * 1.7);
        });
        gl.disable(gl.BLEND);
      }
      halo.forEach((to, i) => {
        const from = halo[i - 1] ?? film;
        pass(to, blur, from, () => {
          gl.uniform2f(blur.u('uStep'), 1 / from.w, 1 / from.h);
          gl.uniform1f(blur.u('uGain'), 1);
        });
      });
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = halo.length - 1; i > 0; i--)
        pass(halo[i - 1], blur, halo[i], () => {
          gl.uniform2f(blur.u('uStep'), 1 / halo[i].w, 1 / halo[i].h);
          gl.uniform1f(blur.u('uGain'), 1);
        });
      gl.disable(gl.BLEND);
      pass(null, develop, film, () => {
        bind(develop, 'uBloom', 1, halo[0].tex);
        gl.uniform1f(develop.u('uSeed'), seed % 997);
        gl.uniform1f(develop.u('uExposure'), scene.exposure ?? 1);
      });
      gl.finish();
    }
    return { texture, makeSlab, frame };
  }
  window.Studio = { studio, V, M, linear };
})();
