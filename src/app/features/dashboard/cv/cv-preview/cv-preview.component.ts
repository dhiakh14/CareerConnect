import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild } from '@angular/core';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { firstValueFrom } from 'rxjs';

import { Cv } from '../../../../models/career.models';
import { CvService } from '../../../../services/cv.service';
import { PdfService } from '../../../../services/pdf.service';

/** Width of the pages on the screen, in pixels, for each zoom step. */
const WIDTHS = [420, 600, 780, 1000, 1300];

/** Shows every page of a CV in a window above the page. */
@Component({
  selector: 'app-cv-preview',
  templateUrl: './cv-preview.component.html',
  styleUrls: ['./cv-preview.component.css']
})
export class CvPreviewComponent implements AfterViewInit, OnDestroy {
  @Input({ required: true }) cv!: Cv;

  @Output() closed = new EventEmitter<void>();
  @Output() download = new EventEmitter<void>();

  @ViewChild('dialog') private dialog!: ElementRef<HTMLDialogElement>;
  @ViewChild('pages') private pages!: ElementRef<HTMLElement>;

  readonly lastStep = WIDTHS.length - 1;
  step = 2;
  loading = true;
  error = '';

  private pdf?: PDFDocumentProxy;
  private destroyed = false;

  constructor(private cvService: CvService, private pdfService: PdfService) {}

  get width(): number {
    return WIDTHS[this.step];
  }

  ngAfterViewInit(): void {
    this.dialog.nativeElement.showModal();
    this.show();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.pdf?.loadingTask.destroy();
  }

  /** A click on the dark background closes the window. */
  onClick(event: MouseEvent): void {
    if (event.target === this.dialog.nativeElement) {
      this.dialog.nativeElement.close();
    }
  }

  private async show(): Promise<void> {
    try {
      this.pdf = await this.pdfService.open(await firstValueFrom(this.cvService.getFile(this.cv)));
      for (let number = 1; number <= this.pdf.numPages && !this.destroyed; number++) {
        const canvas = document.createElement('canvas');
        await this.pdfService.draw(await this.pdf.getPage(number), canvas, 1600);
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `${this.cv.name}, ${number} / ${this.pdf.numPages}`);
        this.pages.nativeElement.append(canvas);
        this.loading = false;
      }
    } catch {
      if (!this.destroyed) {
        this.error = 'cv.errors.unreadable';
      }
    } finally {
      this.loading = false;
      if (this.destroyed) {
        this.pdf?.loadingTask.destroy();
      }
    }
  }
}
