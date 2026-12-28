import { Injectable } from '@angular/core';
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';

import { Cv } from '../models/career.models';
import { TextPage } from './cv-parser';

/** What the application learns by reading a CV. */
export type PdfContent = Pick<Cv, 'pages' | 'text' | 'hasLink' | 'thumbnail'>;

const THUMBNAIL_WIDTH = 760;

/** Reads PDF files with PDF.js, entirely in the browser. */
@Injectable({ providedIn: 'root' })
export class PdfService {

  async read(file: Blob): Promise<PdfContent> {
    const pdf = await this.open(file);
    try {
      const texts: string[] = [];
      let hasLink = false;
      for (let number = 1; number <= pdf.numPages; number++) {
        const page = await pdf.getPage(number);
        const { items } = await page.getTextContent();
        texts.push(items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '').join(''));
        const annotations = await page.getAnnotations();
        hasLink ||= annotations.some(({ url }) => /^https?:/.test(url ?? ''));
      }

      const text = texts.join('\n').trim();
      const canvas = document.createElement('canvas');
      await this.draw(await pdf.getPage(1), canvas, THUMBNAIL_WIDTH);
      return {
        pages: pdf.numPages,
        text,
        hasLink: hasLink || /https?:\/\/|www\.|linkedin\.com|github\.com/i.test(text),
        thumbnail: canvas.toDataURL('image/jpeg', 0.85)
      };
    } finally {
      await pdf.loadingTask.destroy();
    }
  }

  /** The texts with their place and their weight, and the addresses of the links. */
  async readLayout(file: Blob): Promise<{ pages: TextPage[]; urls: string[] }> {
    const pdf = await this.open(file);
    try {
      const pages: TextPage[] = [];
      const urls: string[] = [];
      for (let number = 1; number <= pdf.numPages; number++) {
        const page = await pdf.getPage(number);
        await page.getOperatorList(); // Loads the fonts, which say if a text is bold.
        const { items } = await page.getTextContent();
        const [left, bottom, right, top] = page.view;
        pages.push({
          width: right - left,
          height: top - bottom,
          pieces: items.flatMap(item => 'str' in item && item.str.trim() ? [{
            text: item.str,
            x: item.transform[4] - left,
            y: item.transform[5] - bottom,
            width: item.width,
            size: item.height,
            bold: this.isBold(page, item.fontName)
          }] : [])
        });
        const annotations = await page.getAnnotations();
        urls.push(...annotations.map(({ url }) => url ?? '').filter(url => /^https?:/.test(url)));
      }
      return { pages, urls };
    } finally {
      await pdf.loadingTask.destroy();
    }
  }

  /** The caller must call loadingTask.destroy() on the document when it is no longer needed. */
  async open(file: Blob): Promise<PDFDocumentProxy> {
    // Downloaded only when a CV is opened, so that the other pages stay light.
    const [pdfjs, worker] = await Promise.all([
      import('pdfjs-dist'),
      // @ts-ignore: this file of PDF.js has no types.
      import('pdfjs-dist/build/pdf.worker.js')
    ]);
    (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker;

    // isEvalSupported: false keeps a malicious PDF from running code.
    return pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false, verbosity: 0 }).promise;
  }

  /** Draws a page. The width is in real pixels. */
  async draw(page: PDFPageProxy, canvas: HTMLCanvasElement, width: number): Promise<void> {
    const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvasContext: canvas.getContext('2d')!, viewport }).promise;
  }

  private isBold(page: PDFPageProxy, fontName: string): boolean {
    if (!page.commonObjs.has(fontName)) {
      return false;
    }
    const font = page.commonObjs.get(fontName);
    return !!font.bold || /bold|black|heavy/i.test(font.name ?? '');
  }
}
