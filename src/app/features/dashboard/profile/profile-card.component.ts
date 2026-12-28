import { Component, ElementRef, Input, NgZone, OnChanges } from '@angular/core';
import {
  CanvasTexture, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PlaneGeometry, Shape,
  SphereGeometry, TorusGeometry
} from 'three';

import { User } from '../../../models/career.models';
import { SceneBase, drawing, fit, lacquer } from '../scene-base';

const WIDTH = 3.5;
const HEIGHT = 2.2;
const DEPTH = 0.07;
const CORNER = 0.17;
/** Size of the drawing, in pixels. */
const PIXELS = { width: 1400, height: 880 };

/** The profile, as a glossy card. A click turns it over. */
@Component({
  selector: 'app-profile-card',
  template: '',
  styles: [':host { display: block; }']
})
export class ProfileCardComponent extends SceneBase implements OnChanges {
  @Input({ required: true }) user!: User;
  /** Small texts of the card, in the language of the page. */
  @Input({ required: true }) texts!: { noHeadline: string; noSkills: string; languages: string; links: string; empty: string };

  protected readonly view = { width: 4.6, height: 4.1, cameraY: 0.35, targetY: -0.25 };

  private readonly card = new Group();
  private readonly beads = new Group();
  private front!: MeshPhysicalMaterial;
  private back!: MeshPhysicalMaterial;
  private turned = false;
  private photo?: HTMLImageElement;

  constructor(host: ElementRef<HTMLElement>, zone: NgZone) {
    super(host, zone);
  }

  ngOnChanges(): void {
    if (this.renderer) {
      this.zone.runOutsideAngular(() => this.updatePhoto());
    }
  }

  protected build(): void {
    const body = new ExtrudeGeometry(roundedRectangle(WIDTH, HEIGHT, CORNER), {
      depth: DEPTH, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 5, curveSegments: 24
    }).translate(0, 0, -DEPTH / 2);
    this.card.add(new Mesh(body, new MeshPhysicalMaterial({
      color: '#a5b4fc', metalness: 0.9, roughness: 0.18, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.5
    })));

    this.front = this.face(1);
    this.back = this.face(-1);

    const ring = new Mesh(
      new TorusGeometry(2.1, 0.014, 10, 180).rotateX(Math.PI / 2),
      new MeshBasicMaterial({ color: '#a5b4fc', transparent: true, opacity: 0.7 })
    );
    ['#22d3ee', '#f472b6', '#fbbf24'].forEach((color, i) => {
      const angle = (i / 3) * Math.PI * 2;
      const bead = new Mesh(new SphereGeometry(0.11, 40, 40), lacquer(color));
      bead.position.set(Math.cos(angle) * 2.1, 0, Math.sin(angle) * 2.1);
      this.beads.add(bead);
    });
    this.beads.add(ring);
    this.beads.position.y = -1.25;
    this.scene.add(this.card, this.beads);
    this.updatePhoto();
  }

  protected move(ease: number): void {
    const turn = (this.turned ? Math.PI : 0) - 0.22 + this.pointer.x * 0.3 + Math.sin(this.time * 0.7) * 0.05;
    this.card.rotation.y += (turn - this.card.rotation.y) * ease;
    this.card.rotation.x += (0.06 + this.pointer.y * 0.2 - this.card.rotation.x) * ease;
    this.card.position.y = 0.2 + Math.sin(this.time * 1.1) * 0.06;
    this.beads.rotation.y = this.time * 0.35 + 0.6;
  }

  protected override onClick(event: MouseEvent): void {
    if (this.isClickable(event)) {
      this.turned = !this.turned;
      this.refresh();
    }
  }

  protected override isClickable(event: MouseEvent): boolean {
    return !!this.objectAt(event, this.card);
  }

  private face(side: 1 | -1): MeshPhysicalMaterial {
    const material = new MeshPhysicalMaterial({
      // Little reflection, so that the text stays easy to read.
      transparent: true, toneMapped: false, color: '#9a9a9a', roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.12,
      emissive: '#ffffff', emissiveIntensity: 0.62, envMapIntensity: 0.35
    });
    const mesh = new Mesh(new PlaneGeometry(WIDTH, HEIGHT), material);
    mesh.position.z = side * (DEPTH / 2 + 0.023);
    mesh.rotation.y = side === 1 ? 0 : Math.PI;
    this.card.add(mesh);
    return material;
  }

  /** The photo takes a moment to load, so the card is drawn without it first. */
  private updatePhoto(): void {
    const { photo } = this.user;
    if (photo && this.photo?.src !== photo) {
      const image = new Image();
      image.onload = () => this.user.photo === photo && this.draw();
      image.src = photo;
      this.photo = image;
    } else if (!photo) {
      this.photo = undefined;
    }
    this.draw();
  }

  private draw(): void {
    this.paint(this.front, drawing(PIXELS.width, PIXELS.height, context => this.drawFront(context)));
    this.paint(this.back, drawing(PIXELS.width, PIXELS.height, context => this.drawBack(context)));
    this.refresh();
  }

  private paint(material: MeshPhysicalMaterial, texture: CanvasTexture): void {
    material.map?.dispose();
    material.map = texture;
    material.emissiveMap = texture;
    material.needsUpdate = true;
  }

  private background(context: CanvasRenderingContext2D): void {
    const { width, height } = PIXELS;
    context.beginPath();
    context.roundRect(0, 0, width, height, (CORNER / WIDTH) * width);
    context.clip();
    const color = context.createLinearGradient(0, 0, width, height);
    color.addColorStop(0, '#2563eb');
    color.addColorStop(0.5, '#4f46e5');
    color.addColorStop(1, '#9333ea');
    context.fillStyle = color;
    context.fillRect(0, 0, width, height);

    // Large pale circles, like the pattern of a bank card.
    context.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    context.lineWidth = 46;
    [220, 380, 540, 700].forEach(radius => {
      context.beginPath();
      context.arc(width, 0, radius, 0, Math.PI * 2);
      context.stroke();
    });
    context.textBaseline = 'middle';
    context.fillStyle = '#fff';
  }

  private drawFront(context: CanvasRenderingContext2D): void {
    const { user, texts } = this;
    this.background(context);
    context.textAlign = 'right';
    context.font = '800 46px Inter, sans-serif';
    context.fillText('CareerConnect', 1320, 92);
    context.textAlign = 'left';

    // Photo, or initials
    context.save();
    context.beginPath();
    context.arc(250, 290, 160, 0, Math.PI * 2);
    context.fillStyle = 'rgba(255, 255, 255, 0.2)';
    context.fill();
    context.clip();
    if (this.photo?.complete && this.photo.naturalWidth) {
      context.drawImage(this.photo, 90, 130, 320, 320);
    } else {
      context.fillStyle = '#fff';
      context.font = '800 124px Inter, sans-serif';
      context.textAlign = 'center';
      context.fillText((user.firstName.charAt(0) + user.lastName.charAt(0)).toUpperCase(), 250, 298);
    }
    context.restore();
    context.beginPath();
    context.arc(250, 290, 160, 0, Math.PI * 2);
    context.strokeStyle = '#fff';
    context.lineWidth = 9;
    context.stroke();

    context.font = '800 82px Inter, sans-serif';
    context.fillText(fit(context, `${user.firstName} ${user.lastName}`, 850), 470, 252);
    context.font = '500 47px Inter, sans-serif';
    context.fillStyle = user.headline ? '#e0e7ff' : 'rgba(255, 255, 255, 0.6)';
    context.fillText(fit(context, user.headline || texts.noHeadline, 850), 470, 332);
    if (user.location) {
      context.font = '500 40px Inter, sans-serif';
      context.fillStyle = '#c7d2fe';
      context.fillText(fit(context, user.location, 850), 470, 396);
    }
    this.chips(context, user.skills.map(({ name }) => name), 560, texts.noSkills);
  }

  private drawBack(context: CanvasRenderingContext2D): void {
    const { user, texts } = this;
    this.background(context);
    const title = (text: string, y: number) => {
      context.font = '600 40px Inter, sans-serif';
      context.fillStyle = '#c7d2fe';
      context.fillText(text, 90, y);
    };
    title(texts.languages, 110);
    this.chips(context, (user.languages ?? []).map(({ name, level }) => level === 'native' ? name : `${name} ${level}`), 170, texts.empty, 1);

    title(texts.links, 380);
    const links = Object.values(user.links ?? {}).filter(Boolean).map(link => link.replace(/^https?:\/\/(www\.)?/, ''));
    context.fillStyle = links.length ? '#fff' : 'rgba(255, 255, 255, 0.6)';
    context.font = '600 50px Inter, sans-serif';
    (links.length ? links : [texts.empty]).forEach((link, i) => context.fillText(fit(context, link, 1200), 90, 456 + i * 78));
    context.font = '500 42px Inter, sans-serif';
    context.fillStyle = '#e0e7ff';
    context.fillText(fit(context, [user.email, user.phone].filter(Boolean).join('  ·  '), 1220), 90, 790);
  }

  /** Rounded labels, on as many rows as allowed. */
  private chips(context: CanvasRenderingContext2D, names: string[], top: number, empty: string, rows = 2): void {
    context.font = '600 44px Inter, sans-serif';
    if (names.length === 0) {
      context.fillStyle = 'rgba(255, 255, 255, 0.6)';
      context.fillText(empty, 90, top + 45);
      return;
    }
    let x = 90;
    let row = 0;
    for (const name of names) {
      const width = context.measureText(name).width + 64;
      if (x + width > 1320) {
        x = 90;
        row++;
      }
      if (row >= rows) {
        return;
      }
      const y = top + row * 112;
      context.fillStyle = 'rgba(255, 255, 255, 0.2)';
      context.beginPath();
      context.roundRect(x, y, width, 90, 45);
      context.fill();
      context.fillStyle = '#fff';
      context.fillText(name, x + 32, y + 47);
      x += width + 22;
    }
  }
}

function roundedRectangle(width: number, height: number, radius: number): Shape {
  const [x, y] = [width / 2, height / 2];
  return new Shape()
    .moveTo(-x + radius, -y).lineTo(x - radius, -y).quadraticCurveTo(x, -y, x, -y + radius)
    .lineTo(x, y - radius).quadraticCurveTo(x, y, x - radius, y)
    .lineTo(-x + radius, y).quadraticCurveTo(-x, y, -x, y - radius)
    .lineTo(-x, -y + radius).quadraticCurveTo(-x, -y, -x + radius, -y);
}
