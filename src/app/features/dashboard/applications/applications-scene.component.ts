import { Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, Output } from '@angular/core';
import { Group, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import { ApplicationStatus, JobApplication } from '../../../models/career.models';
import { SceneBase, drawing, fit, lacquer } from '../scene-base';

/** The steps of the staircase, from left to right. */
const STEPS: { status: ApplicationStatus; color: string }[] = [
  { status: 'applied', color: '#2563eb' },
  { status: 'review', color: '#6d4aed' },
  { status: 'interview', color: '#a21caf' },
  { status: 'accepted', color: '#059669' }
];
const STEP_WIDTH = 1.62;
const STEP_DEPTH = 1.7;
const FLOOR = -1.75;
/** More balls would not fit on a step. */
const BALLS_PER_STEP = 6;

interface Ball {
  mesh: Mesh;
  x: number;
  y: number;
  z: number;
  phase: number;
}

/** Each application is a ball that climbs a staircase. The refused ones wait on the floor. */
@Component({
  selector: 'app-applications-scene',
  template: '',
  styles: [':host { display: block; }']
})
export class ApplicationsSceneComponent extends SceneBase implements OnChanges {
  @Input({ required: true }) applications: JobApplication[] = [];
  /** Name of each status, in the language of the page. */
  @Input({ required: true }) labels!: Record<ApplicationStatus, string>;

  /** Id of the application the visitor clicked. */
  @Output() selected = new EventEmitter<number>();

  protected readonly view = { width: 7.3, height: 5.3, cameraY: 2.4, targetY: -0.5 };

  private readonly stage = new Group();
  private readonly signs = new Group();
  private readonly ballGroup = new Group();
  private readonly balls = new Map<number, Ball>();
  private halo?: Mesh;

  constructor(host: ElementRef<HTMLElement>, zone: NgZone) {
    super(host, zone);
  }

  ngOnChanges(): void {
    if (this.renderer) {
      this.zone.runOutsideAngular(() => this.updateBalls());
    }
  }

  protected build(): void {
    STEPS.forEach(({ color }, i) => {
      const height = this.stepTop(i) - FLOOR;
      const step = new Mesh(new RoundedBoxGeometry(STEP_WIDTH - 0.05, height, STEP_DEPTH, 6, 0.1), lacquer(color));
      step.position.set(this.stepX(i), FLOOR + height / 2, 0);
      this.stage.add(step);
    });

    // A ring of light above the last step.
    this.halo = new Mesh(
      new TorusGeometry(0.62, 0.02, 12, 90).rotateX(Math.PI / 2),
      new MeshBasicMaterial({ color: '#fde68a', transparent: true, opacity: 0.9 })
    );
    this.halo.position.set(this.stepX(3), this.stepTop(3) + 0.06, 0);
    this.stage.add(this.halo, this.signs, this.ballGroup);
    this.scene.add(this.stage);
    this.updateBalls();
  }

  protected move(ease: number): void {
    for (const { mesh, x, y, z, phase } of this.balls.values()) {
      const jump = Math.abs(x - mesh.position.x) * 0.5;
      // The letter always looks at the visitor.
      mesh.rotation.y = -this.stage.rotation.y - Math.atan2(mesh.position.x, this.camera.position.z);
      mesh.position.x += (x - mesh.position.x) * ease;
      mesh.position.z += (z - mesh.position.z) * ease;
      mesh.position.y += (y + jump + Math.max(0, Math.sin(this.time * 1.6 + phase)) * 0.05 - mesh.position.y) * ease;
    }
    this.stage.rotation.y += (-0.2 + this.pointer.x * 0.16 - this.stage.rotation.y) * ease;
    this.stage.rotation.x += (this.pointer.y * 0.06 - this.stage.rotation.x) * ease;
    this.halo?.scale.setScalar(1 + Math.sin(this.time * 2) * 0.05);
  }

  protected override onClick(event: MouseEvent): void {
    const id = this.idAt(event);
    if (id) {
      this.selected.emit(id);
    }
  }

  protected override isClickable(event: MouseEvent): boolean {
    return !!this.idAt(event);
  }

  private idAt(event: MouseEvent): number | undefined {
    const object: Object3D | undefined = this.objectAt(event, this.stage);
    return [...this.balls].find(([, { mesh }]) => mesh === object)?.[0];
  }

  private stepX(i: number): number {
    return (i - (STEPS.length - 1) / 2) * STEP_WIDTH;
  }

  private stepTop(i: number): number {
    return FLOOR + 0.75 + i * 0.52;
  }

  private updateBalls(): void {
    this.free(this.signs);
    this.signs.clear();
    STEPS.forEach(({ status }, i) => this.addSign(status, i));

    const shown = new Map<number, JobApplication>();
    [...STEPS.map(({ status }) => status), 'rejected' as const].forEach((status, i) => {
      const list = this.applications.filter(item => item.status === status).slice(0, BALLS_PER_STEP);
      list.forEach((application, rank) => {
        shown.set(application.id, application);
        const ball = this.balls.get(application.id) ?? this.addBall(application);
        const row = Math.floor(rank / 3);
        const inRow = Math.min(3, list.length - row * 3);
        const offset = (rank % 3) - (inRow - 1) / 2;
        const onFloor = status === 'rejected';
        ball.x = onFloor ? this.stepX(0) - 0.35 + rank * 0.5 : this.stepX(i) + offset * 0.5;
        ball.y = (onFloor ? FLOOR : this.stepTop(i)) + 0.24;
        ball.z = onFloor ? STEP_DEPTH / 2 + 0.55 : 0.42 - row * 0.62;
        ball.mesh.scale.setScalar(onFloor ? 0.8 : 1);
      });
    });

    for (const [id, { mesh }] of this.balls) {
      if (!shown.has(id)) {
        this.free(mesh);
        this.ballGroup.remove(mesh);
        this.balls.delete(id);
      }
    }
    this.refresh();
  }

  /** A glossy ball with the letter of the company. */
  private addBall({ id, job }: JobApplication): Ball {
    const material = lacquer('#cfcfe6');
    material.metalness = 0;
    material.map = drawing(512, 256, context => {
      context.fillStyle = job.color;
      context.fillRect(0, 0, 512, 256);
      context.fillStyle = '#312e81';
      context.font = '800 128px Inter, sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      // The middle of the left half faces the visitor.
      context.fillText(job.logo, 128, 132);
    });
    const mesh = new Mesh(new SphereGeometry(0.24, 48, 32), material);
    mesh.position.set(this.stepX(0) - 2.5, 1.5, 0.4);
    this.ballGroup.add(mesh);
    const ball: Ball = { mesh, x: 0, y: 0, z: 0, phase: this.balls.size * 1.7 };
    this.balls.set(id, ball);
    return ball;
  }

  /** The number of applications and the name of the status, in front of a step. */
  private addSign(status: ApplicationStatus, i: number): void {
    const count = this.applications.filter(item => item.status === status).length;
    const map = drawing(512, 230, context => {
      context.fillStyle = '#ffffff';
      context.textAlign = 'center';
      context.font = '800 128px Inter, sans-serif';
      context.fillText(String(count), 256, 118);
      context.font = '600 56px Inter, sans-serif';
      context.fillStyle = 'rgba(255, 255, 255, 0.92)';
      context.fillText(fit(context, this.labels[status], 490), 256, 196);
    });
    const sign = new Mesh(new PlaneGeometry(1.42, 0.638), new MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
    sign.position.set(this.stepX(i), this.stepTop(i) - 0.4, STEP_DEPTH / 2 + 0.012);
    this.signs.add(sign);
  }
}
