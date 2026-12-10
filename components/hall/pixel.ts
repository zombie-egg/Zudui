import * as THREE from 'three'

// 像素画渲染：先把 3D 场景画到一张低分辨率画布上，再用最近邻放大到屏幕
// 放大时顺带做三件事：按深度描 1 像素深色轮廓、暖色调色、带抖动的色阶量化
// 模型本身仍是完整的 3D（2.5D 视角不变），只是最终画面呈现为像素画

const FRAG = /* glsl */ `
uniform sampler2D map;
uniform sampler2D depth;
uniform vec2 texel;
uniform float near;
uniform float far;
uniform float ortho;
uniform float edge;
uniform float levels;
uniform vec3 inkColor;
varying vec2 vUv;

float viewZ(vec2 uv) {
  float d = texture2D(depth, uv).x;
  if (ortho > 0.5) return near + d * (far - near);
  return (near * far) / (far - d * (far - near));
}

// 4×4 Bayer 抖动矩阵
float bayer(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int i = x + y * 4;
  float m[16];
  m[0] = 0.0; m[1] = 8.0; m[2] = 2.0; m[3] = 10.0;
  m[4] = 12.0; m[5] = 4.0; m[6] = 14.0; m[7] = 6.0;
  m[8] = 3.0; m[9] = 11.0; m[10] = 1.0; m[11] = 9.0;
  m[12] = 15.0; m[13] = 7.0; m[14] = 13.0; m[15] = 5.0;
  for (int k = 0; k < 16; k++) if (k == i) return m[k] / 16.0 - 0.5;
  return 0.0;
}

void main() {
  vec4 src = texture2D(map, vUv);
  vec3 c = linearToOutputTexel(src).rgb;
  float a = src.a;

  // 轮廓：周围有明显更远的像素时，把当前像素压暗，得到贴着物体外缘的 1 像素描边
  float z = viewZ(vUv);
  float zl = viewZ(vUv - vec2(texel.x, 0.0));
  float zr = viewZ(vUv + vec2(texel.x, 0.0));
  float zu = viewZ(vUv + vec2(0.0, texel.y));
  float zd = viewZ(vUv - vec2(0.0, texel.y));
  float gap = max(max(zl, zr), max(zu, zd)) - z;
  float line = step(edge * (1.0 + z * 0.01), gap);

  // 暖色调：暗部偏紫、亮部偏奶油，饱和度略提
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, 1.08);
  c *= mix(vec3(0.93, 0.9, 1.04), vec3(1.04, 1.0, 0.92), smoothstep(0.15, 0.85, l));
  c = mix(c, c * inkColor * 2.2, line * 0.78);

  // 色阶量化 + 抖动，模拟有限调色板
  c += bayer(floor(vUv / texel)) / levels;
  c = floor(clamp(c, 0.0, 1.0) * levels + 0.5) / levels;
  gl_FragColor = vec4(c, a);
}
`

export type PixelOpts = {
  /** 每世界单位对应多少个像素，决定像素颗粒的大小 */
  ppu?: number
  /** 透明背景（形象预览用） */
  alpha?: boolean
  /** 轮廓的深度阈值（世界单位） */
  edge?: number
}

export class PixelPass {
  readonly target: THREE.WebGLRenderTarget
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private scene = new THREE.Scene()
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  size = new THREE.Vector2(1, 1)

  constructor(opts: { edge?: number; levels?: number; ink?: string } = {}) {
    const depthTexture = new THREE.DepthTexture(2, 2)
    this.target = new THREE.WebGLRenderTarget(2, 2, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      depthTexture,
    })
    const ink = new THREE.Color(opts.ink ?? '#3a2630')
    this.quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: {
          map: { value: this.target.texture },
          depth: { value: depthTexture },
          texel: { value: new THREE.Vector2(0.5, 0.5) },
          near: { value: 0.1 },
          far: { value: 100 },
          ortho: { value: 1 },
          edge: { value: opts.edge ?? 0.3 },
          levels: { value: opts.levels ?? 22 },
          inkColor: { value: new THREE.Vector3(ink.r, ink.g, ink.b) },
        },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: FRAG,
        depthTest: false,
        depthWrite: false,
        transparent: true,
      }),
    )
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }

  /** 按低分辨率高度设置画布尺寸 */
  setSize(w: number, h: number) {
    const W = Math.max(1, Math.round(w))
    const H = Math.max(1, Math.round(h))
    if (W === this.size.x && H === this.size.y) return
    this.size.set(W, H)
    this.target.setSize(W, H)
    this.quad.material.uniforms.texel.value.set(1 / W, 1 / H)
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.OrthographicCamera | THREE.PerspectiveCamera) {
    const u = this.quad.material.uniforms
    u.near.value = camera.near
    u.far.value = camera.far
    u.ortho.value = (camera as THREE.OrthographicCamera).isOrthographicCamera ? 1 : 0
    renderer.setRenderTarget(this.target)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.clear()
    renderer.render(this.scene, this.cam)
  }

  dispose() {
    this.target.depthTexture?.dispose()
    this.target.dispose()
    this.quad.geometry.dispose()
    this.quad.material.dispose()
  }
}
