import { Component, ElementRef, Input, NgZone } from '@angular/core';
import {
  BufferAttribute, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, SphereGeometry, TorusGeometry
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { SceneBase, lacquer } from '../scene-base';

const RINGS = [
  { radius: 1.75, tilt: 0.42, speed: 0.5, color: '#22d3ee' },
  { radius: 2.05, tilt: -0.55, speed: -0.38, color: '#f472b6' },
  { radius: 2.32, tilt: 0.12, speed: 0.27, color: '#fbbf24' }
];

/** The assistant, as a drop of liquid glass. It moves faster while it prepares an answer. */
@Component({
  selector: 'app-assistant-orb',
  template: '',
  styles: [':host { display: block; }']
})
export class AssistantOrbComponent extends SceneBase {
  @Input() thinking = false;

  protected readonly view = { width: 5.2, height: 4.2, cameraY: 0.9, targetY: 0 };

  private readonly orbits = new Group();
  private drop!: Mesh;
  /** The points of the perfect sphere. */
  private rest!: Float32Array;
  private energy = 0;
  private clock = 0;

  constructor(host: ElementRef<HTMLElement>, zone: NgZone) {
    super(host, zone);
  }

  protected build(): void {
    const sphere = new IcosahedronGeometry(1.15, 26);
    // Without them, points at the same place become one, and the surface is smooth.
    sphere.deleteAttribute('normal');
    sphere.deleteAttribute('uv');
    const geometry = mergeVertices(sphere);
    sphere.dispose();
    this.rest = Float32Array.from(geometry.attributes['position'].array);
    this.drop = new Mesh(geometry, new MeshPhysicalMaterial({
      color: '#6d4aed', roughness: 0.12, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.03,
      iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 620], envMapIntensity: 1.3
    }));

    RINGS.forEach(({ radius, tilt, color }, i) => {
      const orbit = new Group();
      orbit.rotation.set(tilt, 0, tilt * 0.8);
      orbit.add(new Mesh(
        new TorusGeometry(radius, 0.011, 8, 160).rotateX(Math.PI / 2),
        new MeshBasicMaterial({ color: '#c7d2fe', transparent: true, opacity: 0.55 })
      ));
      const bead = new Mesh(new SphereGeometry(0.12 - i * 0.012, 32, 32), lacquer(color));
      bead.position.x = radius;
      const arm = new Group();
      arm.rotation.y = i * 2.1;
      arm.add(bead);
      orbit.add(arm);
      this.orbits.add(orbit);
    });
    this.scene.add(this.drop, this.orbits);
  }

  protected move(ease: number, delta: number): void {
    this.energy += ((this.thinking ? 1 : 0) - this.energy) * ease * 0.6;
    this.clock += delta * (0.8 + this.energy * 2.6);
    this.wave(0.07 + this.energy * 0.09);

    this.drop.rotation.y = this.clock * 0.25 + this.pointer.x * 0.4;
    this.drop.rotation.x = this.pointer.y * 0.3;
    this.drop.position.y = Math.sin(this.time * 1.1) * 0.06;
    this.orbits.children.forEach((orbit, i) => {
      orbit.children[1].rotation.y -= delta * RINGS[i].speed * (1 + this.energy * 5);
    });
    this.orbits.rotation.y += (this.pointer.x * 0.25 - this.orbits.rotation.y) * ease;
  }

  /** Pushes each point in or out, so that the surface looks liquid. */
  private wave(height: number): void {
    const position = this.drop.geometry.attributes['position'] as BufferAttribute;
    const t = this.clock;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [this.rest[i * 3], this.rest[i * 3 + 1], this.rest[i * 3 + 2]];
      const wave = Math.sin(x * 2.3 + t * 1.3) + Math.sin(y * 2.9 - t * 1.1 + x) + Math.sin(z * 2.5 + t * 0.9 + y * 1.4);
      const size = 1 + (wave / 3) * height * 1.6;
      position.setXYZ(i, x * size, y * size, z * size);
    }
    position.needsUpdate = true;
    this.drop.geometry.computeVertexNormals();
  }
}
