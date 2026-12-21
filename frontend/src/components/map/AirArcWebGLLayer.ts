import {
  MercatorCoordinate,
  type CustomLayerInterface,
  type CustomRenderMethodInput,
  type Map as MapLibreMap,
} from 'maplibre-gl';

export interface RouteArcConfig {
  /** 3D points [lng, lat, altitudeMeters] (altitudeMeters = 0 for surface sea/land corridors, > 0 for 3D air arcs) */
  points: [number, number, number][];
  /** Base RGB [0..1, 0..1, 0..1] */
  colorRgb: [number, number, number];
  /** Highlight / apex RGB [0..1, 0..1, 0..1] */
  highlightRgb: [number, number, number];
  /** Width in CSS pixels */
  widthPx: number;
  /** Whether animation is suppressed (prefers-reduced-motion) */
  reducedMotion: boolean;
}

export type AirArcConfig = RouteArcConfig;

const VERTEX_SHADER = `
precision highp float;

uniform mat4 u_matrix;
uniform vec2 u_viewport;
uniform float u_halfWidth;

attribute vec3 a_pos;
attribute vec3 a_prev;
attribute vec3 a_next;
attribute float a_side;
attribute float a_progress;

varying float v_progress;
varying float v_side;

void main() {
  vec4 clipPos = u_matrix * vec4(a_pos, 1.0);
  vec4 clipPrev = u_matrix * vec4(a_prev, 1.0);
  vec4 clipNext = u_matrix * vec4(a_next, 1.0);

  vec2 ndcPos = clipPos.xy / max(abs(clipPos.w), 1e-5);
  vec2 ndcPrev = clipPrev.xy / max(abs(clipPrev.w), 1e-5);
  vec2 ndcNext = clipNext.xy / max(abs(clipNext.w), 1e-5);

  vec2 screenPos = ndcPos * u_viewport * 0.5;
  vec2 screenPrev = ndcPrev * u_viewport * 0.5;
  vec2 screenNext = ndcNext * u_viewport * 0.5;

  vec2 dir = screenNext - screenPrev;
  float len = length(dir);
  if (len < 1e-4) {
    dir = vec2(1.0, 0.0);
  } else {
    dir /= len;
  }

  vec2 normal = vec2(-dir.y, dir.x);
  vec2 offsetPx = normal * a_side * u_halfWidth;
  vec2 offsetNdc = (offsetPx / (u_viewport * 0.5)) * clipPos.w;

  gl_Position = vec4(clipPos.xy + offsetNdc, clipPos.z, clipPos.w);
  v_progress = a_progress;
  v_side = a_side;
}
`;

const FRAGMENT_SHADER = `
precision highp float;

uniform vec3 u_color;
uniform vec3 u_highlight;
uniform float u_time;
uniform float u_animated;

varying float v_progress;
varying float v_side;

void main() {
  float distFromCenter = abs(v_side);
  // Crisp outer white-parchment rim + smooth antialiased core
  float edgeAlpha = 1.0 - smoothstep(0.72, 1.0, distFromCenter);
  float coreMask = 1.0 - smoothstep(0.46, 0.68, distFromCenter);

  // Elevation shading: richer ochre at endpoints, sunlit gold at apex
  float apexFactor = sin(v_progress * 3.14159265);
  vec3 arcColor = mix(u_color, u_highlight, apexFactor * 0.65);

  // Directional flight pulse traveling origin -> destination
  float pulse = 0.0;
  if (u_animated > 0.5) {
    float head = fract(u_time * 0.38);
    float d = head - v_progress;
    if (d < 0.0) d += 1.0;
    pulse = exp(-d * 10.5) * step(d, 0.28);
  }

  vec3 rimColor = vec3(1.0, 0.99, 0.96);
  vec3 coreWithPulse = mix(arcColor, vec3(1.0, 0.96, 0.85), pulse * 0.85);
  vec3 finalRgb = mix(rimColor, coreWithPulse, coreMask);

  float alpha = edgeAlpha * (0.94 + pulse * 0.06);
  // MapLibre expects premultiplied alpha
  gl_FragColor = vec4(finalRgb * alpha, alpha);
}
`;

type AnyWebGLContext = WebGLRenderingContext | WebGL2RenderingContext;

function compileShader(
  gl: AnyWebGLContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * Native MapLibre Custom WebGL Layer (WebGL1 & WebGL2 compatible) rendering elevated
 * 3D parabolic flight arcs directly in MapLibre's Mercator 3D clip space.
 */
export class AirArcWebGLLayer implements CustomLayerInterface {
  public readonly id = 'nusantara-3d-air-arc';
  public readonly type = 'custom' as const;
  public readonly renderingMode = '3d' as const;

  private map: MapLibreMap | null = null;
  private gl: AnyWebGLContext | null = null;
  private program: WebGLProgram | null = null;
  private buffer: WebGLBuffer | null = null;
  private vertexCount = 0;
  private startTime = performance.now();

  private config: AirArcConfig | null = null;

  private aPos = -1;
  private aPrev = -1;
  private aNext = -1;
  private aSide = -1;
  private aProgress = -1;

  private uMatrix: WebGLUniformLocation | null = null;
  private uViewport: WebGLUniformLocation | null = null;
  private uHalfWidth: WebGLUniformLocation | null = null;
  private uColor: WebGLUniformLocation | null = null;
  private uHighlight: WebGLUniformLocation | null = null;
  private uTime: WebGLUniformLocation | null = null;
  private uAnimated: WebGLUniformLocation | null = null;

  public setArc(config: AirArcConfig | null) {
    this.config = config;
    this.uploadGeometry();
    this.map?.triggerRepaint();
  }

  public onAdd(map: MapLibreMap, gl: AnyWebGLContext) {
    this.map = map;
    this.gl = gl;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    this.program = program;
    this.aPos = gl.getAttribLocation(program, 'a_pos');
    this.aPrev = gl.getAttribLocation(program, 'a_prev');
    this.aNext = gl.getAttribLocation(program, 'a_next');
    this.aSide = gl.getAttribLocation(program, 'a_side');
    this.aProgress = gl.getAttribLocation(program, 'a_progress');

    this.uMatrix = gl.getUniformLocation(program, 'u_matrix');
    this.uViewport = gl.getUniformLocation(program, 'u_viewport');
    this.uHalfWidth = gl.getUniformLocation(program, 'u_halfWidth');
    this.uColor = gl.getUniformLocation(program, 'u_color');
    this.uHighlight = gl.getUniformLocation(program, 'u_highlight');
    this.uTime = gl.getUniformLocation(program, 'u_time');
    this.uAnimated = gl.getUniformLocation(program, 'u_animated');

    this.buffer = gl.createBuffer();
    this.uploadGeometry();
  }

  private uploadGeometry() {
    if (!this.gl || !this.buffer) return;
    if (!this.config || this.config.points.length < 2) {
      this.vertexCount = 0;
      return;
    }

    const merc = this.config.points.map(([lng, lat, alt]) => {
      const m = MercatorCoordinate.fromLngLat([lng, lat], alt);
      return [m.x, m.y, m.z] as [number, number, number];
    });

    const n = merc.length;
    const data = new Float32Array(n * 2 * 11);
    let offset = 0;

    for (let i = 0; i < n; i++) {
      const curr = merc[i];
      const prev = merc[Math.max(0, i - 1)];
      const next = merc[Math.min(n - 1, i + 1)];
      const progress = i / (n - 1);

      for (const side of [-1, 1]) {
        data[offset++] = curr[0];
        data[offset++] = curr[1];
        data[offset++] = curr[2];
        data[offset++] = prev[0];
        data[offset++] = prev[1];
        data[offset++] = prev[2];
        data[offset++] = next[0];
        data[offset++] = next[1];
        data[offset++] = next[2];
        data[offset++] = side;
        data[offset++] = progress;
      }
    }

    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, data, this.gl.DYNAMIC_DRAW);
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, null);
    this.vertexCount = n * 2;
  }

  public render(gl: AnyWebGLContext, options: CustomRenderMethodInput) {
    if (!this.program || !this.buffer || !this.config || this.vertexCount < 4) return;

    const matrix = options.defaultProjectionData?.mainMatrix ?? options.modelViewProjectionMatrix;
    if (!matrix) return;

    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);

    const stride = 11 * 4;
    if (this.aPos >= 0) {
      gl.enableVertexAttribArray(this.aPos);
      gl.vertexAttribPointer(this.aPos, 3, gl.FLOAT, false, stride, 0);
    }
    if (this.aPrev >= 0) {
      gl.enableVertexAttribArray(this.aPrev);
      gl.vertexAttribPointer(this.aPrev, 3, gl.FLOAT, false, stride, 3 * 4);
    }
    if (this.aNext >= 0) {
      gl.enableVertexAttribArray(this.aNext);
      gl.vertexAttribPointer(this.aNext, 3, gl.FLOAT, false, stride, 6 * 4);
    }
    if (this.aSide >= 0) {
      gl.enableVertexAttribArray(this.aSide);
      gl.vertexAttribPointer(this.aSide, 1, gl.FLOAT, false, stride, 9 * 4);
    }
    if (this.aProgress >= 0) {
      gl.enableVertexAttribArray(this.aProgress);
      gl.vertexAttribPointer(this.aProgress, 1, gl.FLOAT, false, stride, 10 * 4);
    }

    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;

    gl.uniformMatrix4fv(this.uMatrix, false, matrix as Float32List);
    gl.uniform2f(this.uViewport, width, height);
    gl.uniform1f(this.uHalfWidth, this.config.widthPx * dpr * 0.5);
    gl.uniform3fv(this.uColor, this.config.colorRgb);
    gl.uniform3fv(this.uHighlight, this.config.highlightRgb);

    const elapsedSec = (performance.now() - this.startTime) / 1000;
    gl.uniform1f(this.uTime, elapsedSec);
    gl.uniform1f(this.uAnimated, this.config.reducedMotion ? 0.0 : 1.0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.CULL_FACE);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.vertexCount);

    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    if (!this.config.reducedMotion) {
      this.map?.triggerRepaint();
    }
  }

  public onRemove(_map: MapLibreMap, gl: AnyWebGLContext) {
    if (this.program) gl.deleteProgram(this.program);
    if (this.buffer) gl.deleteBuffer(this.buffer);
    this.program = null;
    this.buffer = null;
    this.map = null;
    this.gl = null;
  }
}
