import {
  AfterViewInit, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output,
  QueryList, ViewChild, ViewChildren
} from '@angular/core';
import {
  ACESFilmicToneMapping, CylinderGeometry, DirectionalLight, Group, Material, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, PerspectiveCamera, PMREMGenerator, PointLight, Scene, SphereGeometry,
  TorusGeometry, Vector3, WebGLRenderer
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { JobMatch, isInternship } from '../../../models/career.models';

/** Distance to the centre for a score of 100 and for a score of 0. */
const NEAR = 1.75;
const FAR = 4;
const BEAD_ORBIT = 1.12;
const MAX_BEADS = 14;

interface Planet {
  mesh: Mesh;
  angle: number;
  distance: number;
  targetAngle: number;
  targetDistance: number;
}

/** The candidate is in the centre. The better an offer matches, the closer it comes. */
@Component({
  selector: 'app-career-radar',
  templateUrl: './career-radar.component.html',
  styleUrls: ['./career-radar.component.css']
})
export class CareerRadarComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) matches: JobMatch[] = [];
  @Input() selectedId?: number;
  @Input() skillCount = 0;
  @Input() initials = '';

  readonly isInternship = isInternship;

  @Output() selected = new EventEmitter<JobMatch>();

  @ViewChild('canvas') private canvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('core') private core!: ElementRef<HTMLElement>;
  @ViewChildren('planet') private labels!: QueryList<ElementRef<HTMLElement>>;

  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1, 0.1, 80);
  private readonly planets = new Map<number, Planet>();
  private readonly beads = new Group();
  private readonly beam = new Mesh(
    new CylinderGeometry(0.022, 0.022, 1, 12).rotateX(Math.PI / 2),
    new MeshBasicMaterial({ color: '#c4b5fd', transparent: true, opacity: 0.8 })
  );
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private renderer?: WebGLRenderer;
  private resizeObserver?: ResizeObserver;
  private visibilityObserver?: IntersectionObserver;
  private frame = 0;
  private time = 0;
  private lastTime = 0;
  private width = 0;
  private height = 0;
  private cameraDistance = 14;
  private planetSize = 1;
  private pointerX = 0;
  private pointerY = 0;
  private swayX = 0;
  private swayY = 0;

  constructor(private host: ElementRef<HTMLElement>, private zone: NgZone) {}

  ngOnChanges(): void {
    this.updateScene();
    if (this.still && this.width) {
      // The labels of new offers exist after this change is shown.
      setTimeout(() => this.render(1));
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
    this.scene.traverse(object => this.dispose(object as Mesh));
    this.scene.environment?.dispose();
    this.renderer?.dispose();
  }

  trackById(_index: number, match: JobMatch): number {
    return match.job.id;
  }

  private start(): void {
    try {
      this.renderer = new WebGLRenderer({ canvas: this.canvas.nativeElement, alpha: true, antialias: true });
      this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      this.renderer.toneMapping = ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.15;
      this.addLight(this.renderer);
    } catch {
      this.host.nativeElement.classList.add('flat'); // No WebGL: the labels alone still work.
    }
    this.addCentre();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.host.nativeElement);

    if (this.still) {
      return; // A still picture, drawn after each change.
    }
    window.addEventListener('pointermove', this.onPointerMove);

    // The animation only runs while the radar is on screen.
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

    const key = new DirectionalLight('#ffffff', 2.4);
    key.position.set(-4, 8, 6);
    const blue = new PointLight('#38bdf8', 120);
    blue.position.set(-6, 2, 4);
    const pink = new PointLight('#e879f9', 90);
    pink.position.set(6, 3, 2);
    this.scene.add(key, blue, pink);
  }

  /** The candidate, and three orbits for the scores 100, 50 and 0. */
  private addCentre(): void {
    this.scene.add(new Mesh(new SphereGeometry(0.78, 64, 64), lacquer('#5b4bf0')), this.beads, this.beam);

    [NEAR, (NEAR + FAR) / 2, FAR].forEach((radius, i) => {
      const orbit = new Mesh(
        new TorusGeometry(radius, 0.014, 10, 180).rotateX(Math.PI / 2),
        new MeshBasicMaterial({ color: '#a5b4fc', transparent: true, opacity: 0.55 - i * 0.15 })
      );
      this.scene.add(orbit);
    });
  }

  private updateScene(): void {
    for (const [id, planet] of this.planets) {
      if (!this.matches.some(match => match.job.id === id)) {
        this.scene.remove(planet.mesh);
        this.dispose(planet.mesh);
        this.planets.delete(id);
      }
    }

    // The angle depends on the offer only, so that a new score moves it straight to the centre.
    const ids = this.matches.map(match => match.job.id).sort((a, b) => a - b);
    // No offer goes right behind the candidate, where it would be hidden.
    const start = ids.length % 4 === 0 ? Math.PI / ids.length : 0;
    for (const { job, score } of this.matches) {
      const targetAngle = (ids.indexOf(job.id) / ids.length) * Math.PI * 2 + start;
      const targetDistance = FAR - (score / 100) * (FAR - NEAR);
      let planet = this.planets.get(job.id);
      if (!planet) {
        const color = isInternship(job) ? '#0ea5c6' : '#8b3df0';
        const mesh = new Mesh(new SphereGeometry(0.36, 48, 48), lacquer(color));
        planet = { mesh, angle: targetAngle - 0.6, distance: FAR + 1.5, targetAngle, targetDistance };
        this.planets.set(job.id, planet);
        this.scene.add(mesh);
      }
      planet.targetAngle = targetAngle;
      planet.targetDistance = targetDistance;
    }

    // One bead around the candidate for each skill.
    const count = Math.min(this.skillCount, MAX_BEADS);
    while (this.beads.children.length > count) {
      const bead = this.beads.children[this.beads.children.length - 1] as Mesh;
      this.beads.remove(bead);
      this.dispose(bead);
    }
    while (this.beads.children.length < count) {
      this.beads.add(new Mesh(new SphereGeometry(0.085, 24, 24), lacquer('#fbbf24')));
    }
    this.beads.children.forEach((bead, i) => {
      const angle = (i / count) * Math.PI * 2;
      bead.position.set(Math.cos(angle) * BEAD_ORBIT, 0, Math.sin(angle) * BEAD_ORBIT);
    });
  }

  private dispose(object: Mesh): void {
    if (object.isMesh) {
      object.geometry.dispose();
      (object.material as Material).dispose();
    }
  }

  // Animation

  private animate = (now: number): void => {
    const delta = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.time += delta;
    this.render(1 - Math.exp(-delta * 3));
    this.frame = requestAnimationFrame(this.animate);
  };

  /** With an ease of 1, everything is directly at its final place. */
  private render(ease: number): void {
    this.swayX += (this.pointerX * 0.16 - this.swayX) * ease;
    this.swayY += (this.pointerY * 0.08 - this.swayY) * ease;
    const tilt = 0.62 + this.swayY;
    this.camera.position.set(
      Math.sin(this.swayX) * Math.cos(tilt), Math.sin(tilt), Math.cos(this.swayX) * Math.cos(tilt)
    ).multiplyScalar(this.cameraDistance);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();

    for (const [id, planet] of this.planets) {
      planet.angle += (planet.targetAngle - planet.angle) * ease;
      planet.distance += (planet.targetDistance - planet.distance) * ease;
      planet.mesh.position.set(
        Math.cos(planet.angle) * planet.distance,
        Math.sin(this.time * 0.9 + id) * 0.07,
        Math.sin(planet.angle) * planet.distance
      );
      const size = planet.mesh.scale.x + ((id === this.selectedId ? 1.25 : 1) * this.planetSize - planet.mesh.scale.x) * ease;
      planet.mesh.scale.setScalar(size);
    }
    this.beads.rotation.y = this.time * 0.35;

    const chosen = this.planets.get(this.selectedId ?? -1);
    this.beam.visible = !!chosen;
    if (chosen) {
      this.beam.position.copy(chosen.mesh.position).multiplyScalar(0.5);
      this.beam.scale.z = chosen.mesh.position.length();
      this.beam.lookAt(chosen.mesh.position);
    }

    this.renderer?.render(this.scene, this.camera);
    this.place(this.core.nativeElement, new Vector3());
    this.labels.forEach(({ nativeElement }) => {
      const planet = this.planets.get(Number(nativeElement.dataset['id']));
      if (planet) {
        this.place(nativeElement, planet.mesh.position);
        nativeElement.classList.toggle('behind', planet.mesh.position.z < -0.5);
      }
    });
  }

  /** Puts a label on top of a point of the scene. */
  private place(element: HTMLElement, position: Vector3): void {
    const point = position.clone().project(this.camera);
    const x = (point.x + 1) * this.width / 2;
    const y = (1 - point.y) * this.height / 2;
    element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    element.style.zIndex = String(Math.round((1 - point.z) * 10000));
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

    this.planetSize = clientWidth < 500 ? 1.4 : 1;

    // Far enough to see the widest orbit with its labels.
    const view = 2 * Math.tan((this.camera.fov * Math.PI) / 360);
    this.cameraDistance = Math.max(10.6 / (view * this.camera.aspect), 7.4 / view) + 1;
    this.render(this.still ? 1 : 0);
  }
}

function lacquer(color: string): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color, roughness: 0.24, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06
  });
}
