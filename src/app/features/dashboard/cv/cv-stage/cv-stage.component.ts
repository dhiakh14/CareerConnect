import {
  AfterViewInit, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output, ViewChild
} from '@angular/core';
import {
  ACESFilmicToneMapping, BackSide, CanvasTexture, DirectionalLight, Group, LatheGeometry, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Raycaster, Scene,
  SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, WebGLRenderer
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

import { Cv } from '../../../../models/career.models';

/** An A4 page, in units of the 3D scene. */
const PAGE_WIDTH = 2.1;
const PAGE_HEIGHT = 2.97;
const TEXTURE_WIDTH = 760;
const TEXTURE_HEIGHT = Math.round(TEXTURE_WIDTH * PAGE_HEIGHT / PAGE_WIDTH);
/** The drawing shown when there is no CV yet. */
const EMPTY_ID = 0;

interface Sheet {
  group: Group;
  front: MeshPhysicalMaterial;
  thumbnail: string;
  x: number;
  z: number;
  turn: number;
  phase: number;
}

/** The first page of each CV, as sheets of glossy paper. The chosen one stands in front. */
@Component({
  selector: 'app-cv-stage',
  templateUrl: './cv-stage.component.html',
  styleUrls: ['./cv-stage.component.css']
})
export class CvStageComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) cvs: Cv[] = [];
  @Input() selectedId?: number;

  /** Id of the sheet the visitor clicked. */
  @Output() selected = new EventEmitter<number>();

  @ViewChild('canvas') private canvas!: ElementRef<HTMLCanvasElement>;

  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 0.1, 60);
  private readonly stage = new Group();
  private readonly beads = new Group();
  private readonly sheets = new Map<number, Sheet>();
  private readonly paper = curvedPage();
  private readonly raycaster = new Raycaster();
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private renderer?: WebGLRenderer;
  private resizeObserver?: ResizeObserver;
  private visibilityObserver?: IntersectionObserver;
  private frame = 0;
  private time = 0;
  private lastTime = 0;
  private pointerX = 0;
  private pointerY = 0;

  constructor(private host: ElementRef<HTMLElement>, private zone: NgZone) {}

  ngOnChanges(): void {
    this.zone.runOutsideAngular(() => this.updateSheets());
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
    [...this.sheets.keys()].forEach(id => this.removeSheet(id));
    this.scene.traverse(object => {
      if (object instanceof Mesh) {
        object.geometry.dispose();
        object.material.dispose();
      }
    });
    this.paper.dispose();
    this.scene.environment?.dispose();
    this.renderer?.dispose();
  }

  private start(): void {
    const canvas = this.canvas.nativeElement;
    try {
      this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      return; // No WebGL on this device: the list of versions shows the same pages.
    }
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.addLight(this.renderer);
    this.addPlatform();
    this.scene.add(this.stage);

    canvas.addEventListener('click', event => {
      const id = this.sheetAt(event);
      if (id) {
        this.zone.run(() => this.selected.emit(id));
      }
    });
    canvas.addEventListener('pointermove', event => {
      canvas.style.cursor = this.sheetAt(event) ? 'pointer' : '';
    });

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.host.nativeElement);

    if (this.still) {
      return; // A still picture, drawn after each change.
    }
    window.addEventListener('pointermove', this.onPointerMove);

    // The animation only runs while the sheets are on screen.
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
    key.position.set(-3, 5, 8);
    const blue = new PointLight('#38bdf8', 60);
    blue.position.set(-5, -1, 2);
    const pink = new PointLight('#e879f9', 60);
    pink.position.set(5, 2, 1);
    this.scene.add(key, blue, pink);
  }

  /** A lacquered base with a ring of light, and small balls around the sheets. */
  private addPlatform(): void {
    const base = new Mesh(roundBase(1.7, 0.2), lacquer('#4f46e5'));
    base.position.y = -1.9;
    const step = new Mesh(roundBase(1.35, 0.14), lacquer('#7c3aed'));
    step.position.y = -1.76;
    const light = new Mesh(
      new TorusGeometry(2.35, 0.016, 10, 180).rotateX(Math.PI / 2),
      new MeshBasicMaterial({ color: '#a5b4fc', transparent: true, opacity: 0.75 })
    );
    light.position.y = -1.86;

    ['#22d3ee', '#f472b6', '#fbbf24'].forEach((color, i) => {
      const angle = (i / 3) * Math.PI * 2;
      const bead = new Mesh(new SphereGeometry(0.13, 40, 40), lacquer(color));
      bead.position.set(Math.cos(angle) * 2.35, -1.86, Math.sin(angle) * 2.35);
      this.beads.add(bead);
    });
    this.scene.add(base, step, light, this.beads);
  }

  private updateSheets(): void {
    const cvs = this.cvs.length > 0 ? this.cvs : [{ id: EMPTY_ID, thumbnail: '' }];
    for (const [id, sheet] of this.sheets) {
      // A replaced file has another picture, so its sheet is made again.
      if (!cvs.some(cv => cv.id === id && cv.thumbnail === sheet.thumbnail)) {
        this.removeSheet(id);
      }
    }

    // The chosen sheet comes first, then the others go to its right and to its left.
    const chosen = Math.max(0, cvs.findIndex(({ id }) => id === this.selectedId));
    cvs.forEach(({ id, thumbnail }, i) => {
      const order = (i - chosen + cvs.length) % cvs.length;
      const rank = Math.ceil(order / 2);
      const side = order % 2 ? 1 : -1;
      const sheet = this.sheets.get(id) ?? this.addSheet(id, thumbnail);
      sheet.x = order ? side * (1.1 + rank * 0.42) : 0;
      sheet.z = order ? -rank * 1.05 : 0.3;
      sheet.turn = order ? side * -0.42 : -0.16;
    });

    if (this.still && this.renderer) {
      this.render(1);
    }
  }

  private addSheet(id: number, thumbnail: string): Sheet {
    const front = new MeshPhysicalMaterial({
      // Little reflection and no tone mapping, so that the text stays sharp and the colors stay true.
      transparent: true, toneMapped: false, color: '#c4c4c4', roughness: 0.75, clearcoat: 0.16,
      clearcoatRoughness: 0.25, emissive: '#ffffff', emissiveIntensity: 0.5, envMapIntensity: 0.3
    });
    const back = new MeshPhysicalMaterial({ color: '#c7d2fe', roughness: 0.5, side: BackSide });
    const group = new Group();
    group.add(new Mesh(this.paper, front), new Mesh(this.paper, back));
    group.position.set(0, 0.6, -5);
    this.stage.add(group);

    const sheet: Sheet = { group, front, thumbnail, x: 0, z: 0, turn: 0, phase: this.sheets.size * 1.3 };
    this.sheets.set(id, sheet);

    if (thumbnail) {
      const image = new Image();
      image.onload = () => {
        if (this.sheets.get(id) === sheet) {
          this.paint(sheet, context => {
            // Fills the width of the sheet and starts from the top of the page.
            context.drawImage(image, 0, 0, TEXTURE_WIDTH, TEXTURE_WIDTH * image.height / image.width);
          });
        }
      };
      image.src = thumbnail;
    } else {
      this.paint(sheet, drawEmptyCv);
    }
    return sheet;
  }

  /** Draws the page on rounded paper. */
  private paint(sheet: Sheet, draw: (context: CanvasRenderingContext2D) => void): void {
    const canvas = document.createElement('canvas');
    canvas.width = TEXTURE_WIDTH;
    canvas.height = TEXTURE_HEIGHT;
    const context = canvas.getContext('2d')!;
    context.beginPath();
    context.roundRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT, 26);
    context.clip();
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, TEXTURE_WIDTH, TEXTURE_HEIGHT);
    draw(context);

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    sheet.front.map = texture;
    sheet.front.emissiveMap = texture;
    sheet.front.needsUpdate = true;
    if (this.still && this.renderer) {
      this.render(1);
    }
  }

  private removeSheet(id: number): void {
    const sheet = this.sheets.get(id);
    if (sheet) {
      sheet.front.map?.dispose();
      sheet.group.children.forEach(child => ((child as Mesh).material as MeshPhysicalMaterial).dispose());
      this.stage.remove(sheet.group);
      this.sheets.delete(id);
    }
  }

  /** Id of the CV under the pointer, if there is one. */
  private sheetAt(event: MouseEvent): number | undefined {
    const box = this.canvas.nativeElement.getBoundingClientRect();
    const point = new Vector2(
      ((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2
    );
    this.raycaster.setFromCamera(point, this.camera);
    const hit = this.raycaster.intersectObject(this.stage, true)[0];
    return [...this.sheets].find(([, { group }]) => group === hit?.object.parent)?.[0] || undefined;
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
    for (const { group, x, z, turn, phase } of this.sheets.values()) {
      const y = Math.sin(this.time * 1.1 + phase) * 0.06;
      group.position.x += (x - group.position.x) * ease;
      group.position.y += (y - group.position.y) * ease;
      group.position.z += (z - group.position.z) * ease;
      group.rotation.y += (turn + this.pointerX * 0.22 - group.rotation.y) * ease;
      group.rotation.x += (this.pointerY * 0.1 - 0.04 - group.rotation.x) * ease;
    }
    this.beads.rotation.y = this.time * 0.35 + 0.5;
    this.renderer?.render(this.scene, this.camera);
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
    this.renderer?.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / clientHeight;

    // Far enough to see the ring from side to side and the sheet from top to bottom.
    const view = 2 * Math.tan((this.camera.fov * Math.PI) / 360);
    const distance = Math.max(5.6 / (view * this.camera.aspect), 5.1 / view);
    this.camera.position.set(0, 0.9, distance);
    this.camera.lookAt(0, -0.5, 0);
    this.camera.updateProjectionMatrix();
    this.render(this.still ? 1 : 0);
  }
}

/** A sheet of paper that is slightly bent. */
function curvedPage(): PlaneGeometry {
  const geometry = new PlaneGeometry(PAGE_WIDTH, PAGE_HEIGHT, 32, 32);
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) / PAGE_WIDTH;
    const y = position.getY(i) / PAGE_HEIGHT;
    position.setZ(i, x * x * 0.3 - (y - x * 0.35) ** 2 * 0.22);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** A round base with a soft edge. */
function roundBase(radius: number, height: number): LatheGeometry {
  const edge = height / 2;
  const points = [new Vector2(0, -edge)];
  for (let i = 0; i <= 12; i++) {
    const angle = (i / 12 - 0.5) * Math.PI;
    points.push(new Vector2(radius - edge + Math.cos(angle) * edge, Math.sin(angle) * edge));
  }
  return new LatheGeometry([...points, new Vector2(0, edge)], 96);
}

function lacquer(color: string): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color, roughness: 0.22, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06
  });
}

/** A CV without any text: a header, a photo and grey lines. */
function drawEmptyCv(context: CanvasRenderingContext2D): void {
  const block = (x: number, y: number, width: number, height: number, color: string | CanvasGradient) => {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, width, height, height / 2);
    context.fill();
  };
  const gradient = context.createLinearGradient(0, 0, TEXTURE_WIDTH, 260);
  gradient.addColorStop(0, '#2563eb');
  gradient.addColorStop(0.5, '#4f46e5');
  gradient.addColorStop(1, '#9333ea');
  context.fillStyle = gradient;
  context.fillRect(0, 0, TEXTURE_WIDTH, 240);

  context.fillStyle = 'rgba(255, 255, 255, 0.9)';
  context.beginPath();
  context.arc(130, 120, 62, 0, Math.PI * 2);
  context.fill();
  block(230, 78, 330, 34, '#ffffff');
  block(230, 134, 230, 20, 'rgba(255, 255, 255, 0.6)');

  [310, 560, 810].forEach((y, i) => {
    block(68, y, 190 + i * 30, 24, gradient);
    [620, 560, 440].forEach((width, line) => block(68, y + 58 + line * 42, width, 16, '#dbe2f0'));
  });
}
