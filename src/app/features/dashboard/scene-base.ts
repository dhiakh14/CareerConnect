import { AfterViewInit, Directive, ElementRef, NgZone, OnDestroy } from '@angular/core';
import {
  ACESFilmicToneMapping, CanvasTexture, DirectionalLight, Material, Mesh, MeshPhysicalMaterial, Object3D,
  PerspectiveCamera, PMREMGenerator, PointLight, Raycaster, Scene, SRGBColorSpace, Texture, Vector2, WebGLRenderer
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/**
 * What the 3D scenes of the dashboard share: the canvas, the lights, the size and the animation.
 * The scene is decorative, so each page also shows the same information as text.
 */
@Directive()
export abstract class SceneBase implements AfterViewInit, OnDestroy {
  /** The part of the scene that must always be visible, in units of the scene. */
  protected abstract readonly view: { width: number; height: number; cameraY: number; targetY: number };

  protected readonly scene = new Scene();
  protected readonly camera = new PerspectiveCamera(30, 1, 0.1, 80);
  /** Position of the pointer in the window, from -1 to 1. */
  protected readonly pointer = new Vector2();
  /** Seconds since the start of the animation. */
  protected time = 0;
  protected renderer?: WebGLRenderer;
  protected readonly canvas = document.createElement('canvas');

  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly raycaster = new Raycaster();
  private resizeObserver?: ResizeObserver;
  private visibilityObserver?: IntersectionObserver;
  private frame = 0;
  private lastTime = 0;

  constructor(protected host: ElementRef<HTMLElement>, protected zone: NgZone) {}

  /** Adds the objects to the scene, once. */
  protected abstract build(): void;

  /** Moves the objects. An ease of 1 puts them directly at their final place. */
  protected abstract move(ease: number, delta: number): void;

  /** Called for a click on the canvas. */
  protected onClick?(event: MouseEvent): void;
  /** True when a click at this place does something. */
  protected isClickable?(event: MouseEvent): boolean;

  ngAfterViewInit(): void {
    // Outside Angular, so that the animation never triggers change detection.
    this.zone.runOutsideAngular(() => this.start());
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
    this.visibilityObserver?.disconnect();
    window.removeEventListener('pointermove', this.onPointerMove);
    this.free(this.scene);
    this.scene.environment?.dispose();
    this.renderer?.dispose();
  }

  /** Draws the scene again after a change, for the visitors who prefer no animation. */
  protected refresh(): void {
    if (this.still && this.renderer) {
      this.render(1, 0);
    }
  }

  protected objectAt(event: MouseEvent, among: Object3D): Object3D | undefined {
    const box = this.canvas.getBoundingClientRect();
    const point = new Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2
    );
    this.raycaster.setFromCamera(point, this.camera);
    return this.raycaster.intersectObject(among, true)[0]?.object;
  }

  /** Gives back the memory of an object and of everything in it. */
  protected free(root: Object3D): void {
    root.traverse(object => {
      if (object instanceof Mesh) {
        object.geometry.dispose();
        ([] as Material[]).concat(object.material).forEach(material => {
          Object.values(material).forEach(value => value instanceof Texture && value.dispose());
          material.dispose();
        });
      }
    });
  }

  private start(): void {
    try {
      this.renderer = new WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
    } catch {
      return; // No WebGL on this device.
    }
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText = 'display: block; width: 100%; height: 100%;';
    this.host.nativeElement.append(this.canvas);

    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.addLight(this.renderer);
    this.build();

    this.canvas.addEventListener('click', event => this.zone.run(() => this.onClick?.(event)));
    this.canvas.addEventListener('pointermove', event => {
      this.canvas.style.cursor = this.isClickable?.(event) ? 'pointer' : '';
    });
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.host.nativeElement);

    if (this.still) {
      return;
    }
    window.addEventListener('pointermove', this.onPointerMove);
    // The animation only runs while the scene is on screen.
    this.visibilityObserver = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(this.frame);
      if (entry.isIntersecting) {
        this.lastTime = performance.now();
        this.frame = requestAnimationFrame(this.animate);
      }
    });
    this.visibilityObserver.observe(this.host.nativeElement);
  }

  private addLight(renderer: WebGLRenderer): void {
    const generator = new PMREMGenerator(renderer);
    this.scene.environment = generator.fromScene(new RoomEnvironment(), 0.03).texture;
    generator.dispose();

    const key = new DirectionalLight('#ffffff', 1.5);
    key.position.set(-3, 5, 8);
    const blue = new PointLight('#38bdf8', 60);
    blue.position.set(-5, -1, 3);
    const pink = new PointLight('#e879f9', 60);
    pink.position.set(5, 2, 2);
    this.scene.add(key, blue, pink);
  }

  private animate = (now: number): void => {
    const delta = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.time += delta;
    this.render(1 - Math.exp(-delta * 5), delta);
    this.frame = requestAnimationFrame(this.animate);
  };

  private render(ease: number, delta: number): void {
    this.move(ease, delta);
    this.renderer?.render(this.scene, this.camera);
  }

  private onPointerMove = (event: PointerEvent): void => {
    this.pointer.set((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1);
  };

  private resize(): void {
    const { clientWidth, clientHeight } = this.host.nativeElement;
    if (!clientWidth || !clientHeight) {
      return;
    }
    this.renderer?.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / clientHeight;
    const angle = 2 * Math.tan((this.camera.fov * Math.PI) / 360);
    const { width, height, cameraY, targetY } = this.view;
    this.camera.position.set(0, cameraY, Math.max(width / (angle * this.camera.aspect), height / angle));
    this.camera.lookAt(0, targetY, 0);
    this.camera.updateProjectionMatrix();
    this.render(this.still ? 1 : 0, 0);
  }
}

export function lacquer(color: string): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color, roughness: 0.22, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06
  });
}

/** A picture drawn with the 2D canvas, to put on an object. */
export function drawing(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Shortens a text so that it fits in a width. */
export function fit(context: CanvasRenderingContext2D, text: string, width: number): string {
  if (context.measureText(text).width <= width) {
    return text;
  }
  let short = text;
  while (short && context.measureText(`${short}…`).width > width) {
    short = short.slice(0, -1);
  }
  return `${short.trimEnd()}…`;
}
