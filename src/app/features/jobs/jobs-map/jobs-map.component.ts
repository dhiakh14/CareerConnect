import {
  AfterViewInit, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output,
  QueryList, ViewChild, ViewChildren
} from '@angular/core';
import {
  ACESFilmicToneMapping, BufferGeometry, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group,
  LineBasicMaterial, LineLoop, Material, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  PerspectiveCamera, PMREMGenerator, PointLight, RingGeometry, Scene, Shape, SphereGeometry, Vector3,
  WebGLRenderer
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { TUNISIA_OUTLINE } from './tunisia-outline';

/** The areas of the offers. The names are the values of "region" in the offers. */
const CITIES = [
  { name: 'Grand Tunis', longitude: 10.13, latitude: 36.76 },
  { name: 'Bizerte', longitude: 9.83, latitude: 37.2 },
  { name: 'Nabeul', longitude: 10.68, latitude: 36.5 },
  { name: 'Sousse', longitude: 10.55, latitude: 35.8 },
  { name: 'Sfax', longitude: 10.66, latitude: 34.76 },
  { name: 'Gabès', longitude: 10.0, latitude: 33.87 }
];

/** The point of Tunisia placed at the centre of the scene. */
const CENTRE = { longitude: 9.7, latitude: 35.5 };
const THICKNESS = 0.24;

interface Pin {
  head: Mesh<SphereGeometry, MeshPhysicalMaterial>;
  stem: Mesh;
  halo: Mesh;
  height: number;
  size: number;
}

/** Tunisia in 3D, with one pin per city. The more offers a city has, the higher its pin. */
@Component({
  selector: 'app-jobs-map',
  templateUrl: './jobs-map.component.html',
  styleUrls: ['./jobs-map.component.css']
})
export class JobsMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  /** Number of offers for each area. */
  @Input({ required: true }) counts: Record<string, number> = {};
  @Input() selected = '';

  @Output() selectedChange = new EventEmitter<string>();

  @ViewChild('canvas') private canvas!: ElementRef<HTMLCanvasElement>;
  @ViewChildren('label') private labels!: QueryList<ElementRef<HTMLElement>>;

  readonly cities = CITIES;

  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 0.1, 60);
  private readonly pins = new Map<string, Pin>();
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private renderer?: WebGLRenderer;
  private resizeObserver?: ResizeObserver;
  private visibilityObserver?: IntersectionObserver;
  private frame = 0;
  private time = 0;
  private lastTime = 0;
  private width = 0;
  private height = 0;
  private distance = 11;
  private pointerX = 0;
  private pointerY = 0;
  private swayX = 0;
  private swayY = 0;

  constructor(private host: ElementRef<HTMLElement>, private zone: NgZone) {}

  ngOnChanges(): void {
    if (this.still && this.width) {
      this.render(1);
    }
  }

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
      const { geometry, material } = object as Mesh;
      geometry?.dispose();
      (material as Material | undefined)?.dispose();
    });
    this.scene.environment?.dispose();
    this.renderer?.dispose();
  }

  /** A second click on a city removes the choice. */
  choose(name: string): void {
    this.selectedChange.emit(name === this.selected ? '' : name);
  }

  private start(): void {
    try {
      this.renderer = new WebGLRenderer({ canvas: this.canvas.nativeElement, alpha: true, antialias: true });
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      this.renderer.toneMapping = ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.2;
      this.addLight(this.renderer);
    } catch {
      // No WebGL: the names of the cities alone still work.
    }
    this.addCountry();
    this.addPins();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.host.nativeElement);

    if (this.still) {
      return; // A still picture, drawn after each change.
    }
    window.addEventListener('pointermove', this.onPointerMove);

    // The animation only runs while the map is on screen.
    this.visibilityObserver = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(this.frame);
      if (entry.isIntersecting) {
        this.lastTime = performance.now();
        this.frame = requestAnimationFrame(this.animate);
      }
    });
    this.visibilityObserver.observe(this.host.nativeElement);
  }

  // Scene

  private addLight(renderer: WebGLRenderer): void {
    const generator = new PMREMGenerator(renderer);
    this.scene.environment = generator.fromScene(new RoomEnvironment(), 0.03).texture;
    generator.dispose();

    const key = new DirectionalLight('#ffffff', 1.5);
    key.position.set(-6, 5, 5);
    const blue = new PointLight('#38bdf8', 30);
    blue.position.set(-3.5, 2.5, -3);
    const pink = new PointLight('#e879f9', 40);
    pink.position.set(3.5, 2.5, 2.5);
    this.scene.add(key, blue, pink);
  }

  private addCountry(): void {
    const country = new Group();
    const material = new MeshPhysicalMaterial({
      color: '#4338ca', roughness: 0.5, metalness: 0.2, clearcoat: 0.5, clearcoatRoughness: 0.45
    });

    for (const outline of TUNISIA_OUTLINE) {
      const shape = new Shape();
      outline.forEach(([longitude, latitude], i) => {
        const { x, z } = this.project(longitude, latitude);
        i === 0 ? shape.moveTo(x, -z) : shape.lineTo(x, -z);
      });
      const geometry = new ExtrudeGeometry(shape, {
        depth: THICKNESS, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 3
      }).rotateX(-Math.PI / 2);
      const border = new LineLoop(
        new BufferGeometry().setFromPoints(outline.map(([longitude, latitude]) => {
          const { x, z } = this.project(longitude, latitude);
          return new Vector3(x, THICKNESS + 0.035, z);
        })),
        new LineBasicMaterial({ color: '#a5b4fc' })
      );
      country.add(new Mesh(geometry, material), border);
    }
    this.scene.add(country);
  }

  private addPins(): void {
    for (const city of CITIES) {
      const { x, z } = this.project(city.longitude, city.latitude);
      const head = new Mesh(
        new SphereGeometry(0.13, 40, 40),
        new MeshPhysicalMaterial({ color: '#22d3ee', roughness: 0.2, metalness: 0.15, clearcoat: 1 })
      );
      const stem = new Mesh(
        new CylinderGeometry(0.022, 0.022, 1, 12).translate(0, 0.5, 0),
        new MeshBasicMaterial({ color: '#c7d2fe' })
      );
      const halo = new Mesh(
        new RingGeometry(0.13, 0.17, 48).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({ color: '#67e8f9', transparent: true, depthWrite: false })
      );
      stem.position.set(x, THICKNESS, z);
      halo.position.set(x, THICKNESS + 0.05, z);
      head.position.set(x, THICKNESS, z);
      this.scene.add(head, stem, halo);
      this.pins.set(city.name, { head, stem, halo, height: 0, size: 0 });
    }
  }

  /** One unit of the scene is one degree of latitude. A degree of longitude is shorter. */
  private project(longitude: number, latitude: number): { x: number; z: number } {
    return {
      x: (longitude - CENTRE.longitude) * Math.cos((CENTRE.latitude * Math.PI) / 180),
      z: CENTRE.latitude - latitude
    };
  }

  // Animation

  private animate = (now: number): void => {
    const delta = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.time += delta;
    this.render(1 - Math.exp(-delta * 4));
    this.frame = requestAnimationFrame(this.animate);
  };

  /** With an ease of 1, everything is directly at its final place. */
  private render(ease: number): void {
    this.swayX += (this.pointerX * 0.14 - this.swayX) * ease;
    this.swayY += (this.pointerY * 0.06 - this.swayY) * ease;
    const turn = -0.2 + this.swayX;
    const tilt = 1.02 + this.swayY;
    this.camera.position.set(
      Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt)
    ).multiplyScalar(this.distance);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();

    this.pins.forEach((pin, name) => {
      const count = this.counts[name] ?? 0;
      const chosen = name === this.selected;
      pin.height += ((count ? 0.2 + Math.min(count, 10) * 0.05 : 0.08) - pin.height) * ease;
      pin.size += ((chosen ? 1.45 : count ? 1 : 0.55) - pin.size) * ease;

      pin.stem.scale.y = pin.height;
      pin.head.position.y = THICKNESS + pin.height;
      pin.head.scale.setScalar(pin.size);
      pin.head.material.color.set(chosen ? '#fbbf24' : count ? '#22d3ee' : '#818cf8');

      const wave = this.still ? 0.4 : (this.time * 0.45 + pin.head.position.x) % 1;
      const wavePhase = (wave + 1) % 1;
      pin.halo.visible = count > 0;
      pin.halo.scale.setScalar(1 + wavePhase * 1.7);
      (pin.halo.material as MeshBasicMaterial).opacity = (1 - wavePhase) * 0.8;
    });

    this.renderer?.render(this.scene, this.camera);
    this.labels.forEach(({ nativeElement }) => {
      const head = this.pins.get(nativeElement.dataset['city'] ?? '')?.head;
      if (head) {
        this.place(nativeElement, head.position);
      }
    });
  }

  /** Puts a label on top of a point of the scene. */
  private place(element: HTMLElement, position: Vector3): void {
    const point = position.clone().project(this.camera);
    const x = (point.x + 1) * this.width / 2;
    const y = (1 - point.y) * this.height / 2;
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  private onPointerMove = (event: PointerEvent): void => {
    this.pointerX = (event.clientX / window.innerWidth) * 2 - 1;
    this.pointerY = (event.clientY / window.innerHeight) * 2 - 1;
  };

  private resize(): void {
    const { clientWidth, clientHeight } = this.host.nativeElement;
    if (!clientWidth || !clientHeight) {
      return;
    }
    this.width = clientWidth;
    this.height = clientHeight;
    this.renderer?.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();

    // Far enough to see the north, the coast and their labels.
    const view = 2 * Math.tan((this.camera.fov * Math.PI) / 360);
    this.distance = Math.max(5.4 / (view * this.camera.aspect), 4.7 / view);
    this.render(this.still ? 1 : 0);
  }
}
