import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, ViewChild } from '@angular/core';
import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, Color, DirectionalLight, Group, Material,
  Mesh, MeshPhysicalMaterial, PerspectiveCamera, PMREMGenerator, PointLight, Scene, SphereGeometry,
  TorusGeometry, Vector3, WebGLRenderer
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** One unit of the 3D scene is this many pixels on the page. */
const PIXELS_PER_UNIT = 100;
const CAMERA_DISTANCE = 14;

/** A shape and its position around the card, measured from the centre of the card. */
interface Floating {
  object: Group;
  x: number;
  y: number;
  z: number;
  phase: number;
}

@Component({
  selector: 'app-hero-shapes',
  templateUrl: './hero-shapes.component.html',
  styleUrls: ['./hero-shapes.component.css']
})
export class HeroShapesComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas') private canvas!: ElementRef<HTMLCanvasElement>;

  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 0.1, 60);
  private readonly blocks: Mesh[] = [];
  private readonly cube = this.createCube();
  private readonly planet = this.createPlanet();
  private readonly links = this.createLinks();
  private readonly gem = this.createGem();
  private readonly shapes: Floating[] = [
    { object: this.cube, x: -2.45, y: 2.05, z: 0, phase: 0 },
    { object: this.planet, x: 2.35, y: 2.2, z: -0.6, phase: 1.7 },
    { object: this.links, x: -2.3, y: -2.35, z: 0, phase: 3.1 },
    { object: this.gem, x: 2.5, y: -1.9, z: 0, phase: 4.6 }
  ];

  private renderer?: WebGLRenderer;
  private resizeObserver?: ResizeObserver;
  private visibilityObserver?: IntersectionObserver;
  private frame = 0;
  private time = 0;
  private lastTime = 0;
  private spread = 1;
  private lift = 1;
  private size = 1;
  private pointerX = 0;
  private pointerY = 0;

  constructor(private host: ElementRef<HTMLElement>, private zone: NgZone) {}

  ngAfterViewInit(): void {
    // Outside Angular, so that the animation never triggers change detection.
    this.zone.runOutsideAngular(() => this.start());
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver?.disconnect();
    this.visibilityObserver?.disconnect();
    window.removeEventListener('pointermove', this.onPointerMove);
    this.scene.traverse(object => {
      if (object instanceof Mesh) {
        object.geometry.dispose();
        (object.material as Material).dispose();
      }
    });
    this.scene.environment?.dispose();
    this.renderer?.dispose();
  }

  private start(): void {
    try {
      this.renderer = new WebGLRenderer({ canvas: this.canvas.nativeElement, alpha: true, antialias: true });
    } catch {
      return; // No WebGL on this device: the page simply shows no shapes.
    }
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.addLight(this.renderer);
    this.shapes.forEach(shape => this.scene.add(shape.object));

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.host.nativeElement);

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return; // A still picture, drawn by resize().
    }
    window.addEventListener('pointermove', this.onPointerMove);

    // The animation only runs while the hero is on screen.
    this.visibilityObserver = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(this.frame);
      if (entry.isIntersecting) {
        this.lastTime = performance.now();
        this.frame = requestAnimationFrame(this.animate);
      }
    });
    this.visibilityObserver.observe(this.host.nativeElement);
  }

  /** A virtual studio gives the reflections, and colored lights give the blue and violet edges. */
  private addLight(renderer: WebGLRenderer): void {
    const generator = new PMREMGenerator(renderer);
    this.scene.environment = generator.fromScene(new RoomEnvironment(), 0.03).texture;
    generator.dispose();

    const key = new DirectionalLight('#ffffff', 2.2);
    key.position.set(-4, 7, 8);
    const blue = new PointLight('#38bdf8', 90);
    blue.position.set(-6, -3, 4);
    const pink = new PointLight('#e879f9', 55);
    pink.position.set(6, 3, 3);
    this.scene.add(key, blue, pink);
  }

  // Shapes

  /** Eight rounded blocks that open and close again. */
  private createCube(): Group {
    const group = new Group();
    for (const x of [-1, 1]) {
      for (const y of [-1, 1]) {
        for (const z of [-1, 1]) {
          const geometry = new RoundedBoxGeometry(0.6, 0.6, 0.6, 6, 0.11);
          paintGradient(geometry, new Vector3(x, y, z).multiplyScalar(0.31), 0.62);
          const block = new Mesh(geometry, glossy());
          block.userData['direction'] = new Vector3(x, y, z);
          this.blocks.push(block);
          group.add(block);
        }
      }
    }
    return group;
  }

  /** A polished ball with a thin metal ring and a small moon. */
  private createPlanet(): Group {
    const group = new Group();
    const ball = new SphereGeometry(0.62, 64, 64);
    paintGradient(ball, new Vector3(), 0.62);
    group.add(new Mesh(ball, glossy()));

    const orbit = new Group();
    orbit.name = 'orbit';
    orbit.add(new Mesh(new TorusGeometry(0.95, 0.028, 24, 160), chrome()));
    const moon = new Mesh(new SphereGeometry(0.12, 32, 32), chrome());
    moon.position.x = 0.95;
    orbit.add(moon);
    group.add(orbit);
    return group;
  }

  /** Two linked rings: the connection between a candidate and a company. */
  private createLinks(): Group {
    const group = new Group();
    const first = new TorusGeometry(0.5, 0.155, 48, 128);
    paintGradient(first, new Vector3(), 0.6);
    const left = new Mesh(first, glossy());
    left.position.x = -0.32;
    const right = new Mesh(new TorusGeometry(0.5, 0.155, 48, 128), chrome());
    right.position.x = 0.32;
    right.rotation.x = Math.PI / 2;
    group.add(left, right);
    return group;
  }

  /** A clear glass cube with a colored core. */
  private createGem(): Group {
    const group = new Group();
    const core = new RoundedBoxGeometry(0.44, 0.44, 0.44, 6, 0.1);
    paintGradient(core, new Vector3(), 0.24);
    const coreMesh = new Mesh(core, glossy());
    coreMesh.name = 'core';
    const glass = new Mesh(
      new RoundedBoxGeometry(0.95, 0.95, 0.95, 8, 0.16),
      new MeshPhysicalMaterial({
        color: '#c7d2fe',
        roughness: 0.04,
        transmission: 1,
        thickness: 0.2,
        ior: 1.12,
        iridescence: 0.6,
        clearcoat: 1
      })
    );
    group.add(coreMesh, glass);
    return group;
  }

  // Animation

  private animate = (now: number): void => {
    const delta = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.time += delta;

    // The camera follows the mouse softly, which gives the depth.
    const ease = 1 - Math.exp(-delta * 3);
    this.camera.position.x += (this.pointerX * 1.3 - this.camera.position.x) * ease;
    this.camera.position.y += (-this.pointerY * 1 - this.camera.position.y) * ease;
    this.render();
    this.frame = requestAnimationFrame(this.animate);
  };

  private render(): void {
    const t = this.time;

    for (const { object, x, y, z, phase } of this.shapes) {
      object.position.set(x * this.spread, y * this.lift + Math.sin(t * 0.8 + phase) * 0.12, z);
      object.scale.setScalar(this.size);
    }

    // Closed most of the time, then the blocks open for a moment.
    const open = Math.pow(Math.max(0, Math.sin(t * 0.7)), 3) * 0.17;
    for (const block of this.blocks) {
      block.position.copy(block.userData['direction']).multiplyScalar(0.31 + open);
    }
    this.cube.rotation.set(0.5 + Math.sin(t * 0.4) * 0.15, 0.7 + t * 0.35, 0);

    this.planet.getObjectByName('orbit')?.rotation.set(1.25, 0.35, t * 0.6);
    this.links.rotation.set(0.5 + Math.sin(t * 0.5) * 0.2, -0.5 + t * 0.3, 0.45);
    this.gem.rotation.set(0.55, 0.6 - t * 0.3, 0.15);
    this.gem.getObjectByName('core')?.rotation.set(t * 0.5, t * 0.7, 0);

    this.camera.lookAt(0, 0, 0);
    this.renderer?.render(this.scene, this.camera);
  }

  private onPointerMove = (event: PointerEvent): void => {
    this.pointerX = (event.clientX / window.innerWidth) * 2 - 1;
    this.pointerY = (event.clientY / window.innerHeight) * 2 - 1;
  };

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.host.nativeElement;
    if (!width || !height) {
      return;
    }
    this.renderer?.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.position.z = CAMERA_DISTANCE;
    this.camera.fov = (Math.atan(height / PIXELS_PER_UNIT / 2 / CAMERA_DISTANCE) * 360) / Math.PI;
    this.camera.updateProjectionMatrix();
    // On narrow screens the shapes are smaller and stay close to the card.
    const narrow = window.innerWidth <= 768;
    this.spread = Math.min(1, window.innerWidth / PIXELS_PER_UNIT / 2 / (narrow ? 2.9 : 3.1));
    this.lift = narrow ? 0.9 : 1;
    this.size = narrow ? 0.6 : 1;
    this.render();
  }
}

// Materials

/** Lacquered surface that shows the gradient painted on the geometry. */
function glossy(): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.15,
    clearcoat: 1,
    clearcoatRoughness: 0.06
  });
}

function chrome(): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color: '#eef2ff',
    metalness: 0.75,
    roughness: 0.16,
    envMapIntensity: 1.8,
    iridescence: 1,
    iridescenceIOR: 1.6
  });
}

/** Colors a geometry from blue (bottom left) to violet (top right). */
function paintGradient(geometry: BufferGeometry, offset: Vector3, size: number): void {
  const stops = ['#2563eb', '#4f46e5', '#8b5cf6', '#d8b4fe'].map(color => new Color(color));
  const position = geometry.getAttribute('position');
  const colors = new Float32Array(position.count * 3);
  const color = new Color();

  for (let i = 0; i < position.count; i++) {
    const sum = position.getX(i) + offset.x + position.getY(i) + offset.y;
    const progress = Math.min(0.999, Math.max(0, sum / (size * 2.6) + 0.5)) * (stops.length - 1);
    const stop = Math.floor(progress);
    color.lerpColors(stops[stop], stops[stop + 1], progress - stop).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
}
