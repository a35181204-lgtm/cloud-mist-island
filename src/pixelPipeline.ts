import * as THREE from 'three';

export type PixelMode = '270p' | '360p' | 'hd';
export type TimeOfDay = 'day' | 'sunset' | 'night';

/**
 * Upgraded 270p Bright Fairytale 3D-to-Pixel Render Pipeline:
 * - Defaults to crisp 270p (480x270) for punchy readable chibi silhouettes & zero clutter.
 * - Texel-snapped orthographic isometric camera eliminates pixel crawling.
 * - Dual depth + luminance bevel edge pass: warm dark-plum outer outlines + subtle sunlit
 *   1px top-left bevel highlights + storybook 3-band color harmony.
 */
export class PixelPipeline {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly camera: THREE.OrthographicCamera;
  public mode: PixelMode = '270p';

  private rt: THREE.WebGLRenderTarget;
  private postScene: THREE.Scene;
  private postCam: THREE.OrthographicCamera;
  private postMat: THREE.ShaderMaterial;
  private frustumHeight = 12.6;
  private targetPos = new THREE.Vector3();
  private camOffset = new THREE.Vector3(14, 15.5, 14);
  private aspect = 16 / 9;
  private renderWidth = 480;
  private renderHeight = 270;

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.imageRendering = 'pixelated';
    container.appendChild(this.renderer.domElement);

    this.aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    const halfH = this.frustumHeight * 0.5;
    const halfW = halfH * this.aspect;
    this.camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 0.5, 90);
    this.camera.position.copy(this.camOffset);
    this.camera.lookAt(0, 0.75, 0);

    this.rt = this.createTarget(480, 270);

    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.rt.texture },
        tDepth: { value: this.rt.depthTexture },
        uResolution: { value: new THREE.Vector2(480, 270) },
        uCameraNear: { value: this.camera.near },
        uCameraFar: { value: this.camera.far },
        uEnablePixelFX: { value: 1.0 },
        uOutlineColor: { value: new THREE.Color('#2a1f38') },
        uShadowTint: { value: new THREE.Color('#3b3366') },
        uHighlightTint: { value: new THREE.Color('#fff4cc') },
        uQuantLevels: { value: 16.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform vec2 uResolution;
        uniform float uCameraNear;
        uniform float uCameraFar;
        uniform float uEnablePixelFX;
        uniform vec3 uOutlineColor;
        uniform vec3 uShadowTint;
        uniform vec3 uHighlightTint;
        uniform float uQuantLevels;
        varying vec2 vUv;

        float linearDepth(vec2 uv) {
          float d = texture2D(tDepth, uv).x;
          return mix(uCameraNear, uCameraFar, d);
        }

        float luma(vec3 c) {
          return dot(c, vec3(0.299, 0.587, 0.114));
        }

        void main() {
          vec3 col = clamp(texture2D(tDiffuse, vUv).rgb, 0.0, 1.0);
          if (uEnablePixelFX < 0.5) {
            gl_FragColor = vec4(col, 1.0);
            return;
          }

          vec2 px = 1.0 / uResolution;
          float dC = linearDepth(vUv);
          float dL = linearDepth(vUv + vec2(-px.x, 0.0));
          float dR = linearDepth(vUv + vec2(px.x, 0.0));
          float dU = linearDepth(vUv + vec2(0.0, px.y));
          float dD = linearDepth(vUv + vec2(0.0, -px.y));

          // 1. Crisp 1px silhouette outline (foreground pixels darker edge when far behind neighbor)
          float depthDiff = max(max(dL - dC, dR - dC), max(dU - dC, dD - dC));
          float outline = smoothstep(0.38, 0.88, depthDiff);

          // 2. Subtle sunlit 1px bevel highlight along top-left ridges (Riteborn / t3ssel8r style)
          vec3 colU = clamp(texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb, 0.0, 1.0);
          vec3 colL = clamp(texture2D(tDiffuse, vUv + vec2(-px.x, 0.0)).rgb, 0.0, 1.0);
          float depthRidge = smoothstep(0.14, 0.36, max(dC - dU, dC - dL));
          float lumaRidge = smoothstep(0.10, 0.24, max(luma(col) - luma(colU), luma(col) - luma(colL)));
          float bevel = clamp(depthRidge * 0.85 + lumaRidge * 0.45, 0.0, 1.0) * (1.0 - outline);

          // 3. Storybook 3-band cel color harmony: cool-lavender shadows + warm-sunlit highlights
          float lum = luma(col);
          vec3 tinted = col;
          float shadowMask = 1.0 - smoothstep(0.12, 0.44, lum);
          float hiMask = smoothstep(0.62, 0.92, lum);
          tinted = mix(tinted, tinted * mix(vec3(1.0), uShadowTint * 1.45, 0.35), shadowMask * 0.42);
          tinted = mix(tinted, mix(tinted, uHighlightTint, 0.22), hiMask * 0.5);

          // Clean pixel palette quantization
          vec3 quant = floor(clamp(tinted, 0.0, 1.0) * uQuantLevels + 0.5) / uQuantLevels;
          float g = luma(quant);
          quant = clamp(mix(vec3(g), quant, 1.12), 0.0, 1.0);

          // Apply 1px bright bevel highlight and warm dark-plum silhouette outline
          quant = mix(quant, clamp(quant + vec3(0.12, 0.11, 0.07), 0.0, 1.0), bevel * 0.42);
          vec3 finalCol = mix(quant, mix(uOutlineColor, quant * 0.25, 0.3), outline * 0.9);
          gl_FragColor = vec4(finalCol, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat);
    this.postScene.add(quad);

    this.resize(container.clientWidth || 1280, container.clientHeight || 720);
  }

  private createTarget(w: number, h: number): THREE.WebGLRenderTarget {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      type: THREE.UnsignedByteType,
      samples: 0,
    });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const depth = new THREE.DepthTexture(w, h);
    depth.type = THREE.UnsignedIntType;
    depth.minFilter = THREE.NearestFilter;
    depth.magFilter = THREE.NearestFilter;
    rt.depthTexture = depth;
    return rt;
  }

  public setMode(mode: PixelMode): void {
    this.mode = mode;
    const dom = this.renderer.domElement;
    this.resize(dom.parentElement?.clientWidth || 1280, dom.parentElement?.clientHeight || 720);
  }

  public setTimePalette(tod: TimeOfDay): void {
    if (tod === 'day') {
      this.postMat.uniforms.uOutlineColor.value.set('#2a1f38');
      this.postMat.uniforms.uShadowTint.value.set('#433c78');
      this.postMat.uniforms.uHighlightTint.value.set('#fff5cc');
      this.renderer.toneMappingExposure = 1.15;
    } else if (tod === 'sunset') {
      this.postMat.uniforms.uOutlineColor.value.set('#2d192c');
      this.postMat.uniforms.uShadowTint.value.set('#583063');
      this.postMat.uniforms.uHighlightTint.value.set('#ffd29d');
      this.renderer.toneMappingExposure = 1.08;
    } else {
      this.postMat.uniforms.uOutlineColor.value.set('#141124');
      this.postMat.uniforms.uShadowTint.value.set('#1e2652');
      this.postMat.uniforms.uHighlightTint.value.set('#ffdca3');
      this.renderer.toneMappingExposure = 1.02;
    }
  }

  public setZoom(frustumHeight: number): void {
    this.frustumHeight = THREE.MathUtils.clamp(frustumHeight, 7.6, 18.5);
    const halfH = this.frustumHeight * 0.5;
    const halfW = halfH * this.aspect;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
  }

  public resize(width: number, height: number): void {
    const w = Math.max(320, Math.floor(width));
    const h = Math.max(180, Math.floor(height));
    this.aspect = w / h;
    this.renderer.setSize(w, h, false);

    const halfH = this.frustumHeight * 0.5;
    const halfW = halfH * this.aspect;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();

    if (this.mode === '270p') {
      this.renderHeight = 270;
      this.renderWidth = Math.max(320, Math.round(270 * this.aspect));
      this.postMat.uniforms.uQuantLevels.value = 16.0;
    } else if (this.mode === '360p') {
      this.renderHeight = 360;
      this.renderWidth = Math.max(420, Math.round(360 * this.aspect));
      this.postMat.uniforms.uQuantLevels.value = 20.0;
    } else {
      this.renderHeight = h;
      this.renderWidth = w;
    }

    this.rt.dispose();
    this.rt = this.createTarget(this.renderWidth, this.renderHeight);
    this.postMat.uniforms.tDiffuse.value = this.rt.texture;
    this.postMat.uniforms.tDepth.value = this.rt.depthTexture;
    this.postMat.uniforms.uResolution.value.set(this.renderWidth, this.renderHeight);
    this.postMat.uniforms.uEnablePixelFX.value = this.mode === 'hd' ? 0.0 : 1.0;
  }

  public followTarget(worldPos: THREE.Vector3, dt: number, shakeOffset?: THREE.Vector3): void {
    const lerpAlpha = 1 - Math.exp(-9.0 * dt);
    this.targetPos.lerp(worldPos, lerpAlpha);

    const desiredPos = this.targetPos.clone().add(this.camOffset);
    if (shakeOffset) desiredPos.add(shakeOffset);

    this.camera.position.copy(desiredPos);
    this.camera.lookAt(this.targetPos.x, this.targetPos.y + 0.72, this.targetPos.z);

    if (this.mode !== 'hd') {
      this.camera.updateMatrixWorld();
      const worldPerPixel = this.frustumHeight / this.renderHeight;
      const right = new THREE.Vector3();
      const up = new THREE.Vector3();
      const forward = new THREE.Vector3();
      this.camera.matrixWorld.extractBasis(right, up, forward);

      const projX = desiredPos.dot(right);
      const projY = desiredPos.dot(up);
      const snapX = Math.round(projX / worldPerPixel) * worldPerPixel - projX;
      const snapY = Math.round(projY / worldPerPixel) * worldPerPixel - projY;

      this.camera.position.addScaledVector(right, snapX).addScaledVector(up, snapY);
    }
  }

  public render(scene: THREE.Scene): void {
    if (this.mode === 'hd') {
      this.renderer.setRenderTarget(null);
      this.renderer.render(scene, this.camera);
      return;
    }
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCam);
  }
}
