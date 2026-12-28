import { Injectable } from '@angular/core';
import type { PDFDocument, PDFFont, PDFPage } from 'pdf-lib';

import { CvDraft, DraftLine, isLink, splitLabel } from './cv-draft';

export interface BuiltCv {
  file: Blob;
  pages: number;
  /** Letters that the font of the PDF does not have, for example Arabic ones. */
  lostLetters: string;
}

const PAGE = { width: 595.28, height: 841.89 };
/** Smaller text is hard to read once printed. */
const SMALLEST_SCALE = 0.84;
const REPLACEMENTS: Record<string, string> = { '→': '>', '⇒': '>', '≥': '>=', '≤': '<=', '−': '-', '‑': '-', '\u202f': ' ', '\u00a0': ' ', '\u2009': ' ' };

/** Writes a CV as a new PDF: one column, real text and links that work. */
@Injectable({ providedIn: 'root' })
export class CvBuilderService {

  /** With onePage, the content is closer and a little smaller when it does not hold on one page. */
  async build(draft: CvDraft, onePage: boolean): Promise<BuiltCv> {
    let built = await this.write(draft, 1, false);
    for (let scale = 1; onePage && built.pages > 1 && scale >= SMALLEST_SCALE; scale -= 0.04) {
      built = await this.write(draft, scale, true);
    }
    return built;
  }

  private async write(draft: CvDraft, scale: number, compact: boolean): Promise<BuiltCv> {
    // Downloaded only when a CV is improved.
    const library = await import('pdf-lib');
    const pdf = await library.PDFDocument.create();
    pdf.setTitle(['CV', draft.name].filter(Boolean).join(' - '));
    const regular = await pdf.embedFont(library.StandardFonts.Helvetica);
    const bold = await pdf.embedFont(library.StandardFonts.HelveticaBold);
    const writer = new Writer(library, pdf, regular, bold, scale, compact);
    writer.write(draft);
    const bytes = await pdf.save();
    return {
      file: new Blob([bytes], { type: 'application/pdf' }),
      pages: pdf.getPageCount(),
      lostLetters: [...writer.lost].join(' ')
    };
  }
}

type Library = typeof import('pdf-lib');

interface Style {
  font: PDFFont;
  size: number;
  color: ReturnType<Library['rgb']>;
}

/** Writes from top to bottom and adds a page when the current one is full. */
class Writer {
  readonly lost = new Set<string>();

  /** Height of a line, compared with the size of its letters. */
  private readonly leading = this.compact ? 1.28 : 1.36;
  private readonly margin = 46 * this.scale;
  private readonly right = PAGE.width - this.margin;
  private readonly letters = new Set(this.regular.getCharacterSet());
  private readonly dark = this.library.rgb(0.1, 0.13, 0.22);
  private readonly grey = this.library.rgb(0.35, 0.4, 0.5);
  private readonly accent = this.library.rgb(0.25, 0.2, 0.75);
  private readonly body: Style = { font: this.regular, size: 10 * this.scale, color: this.dark };
  private readonly strong: Style = { ...this.body, font: this.bold };

  private page: PDFPage = this.pdf.addPage([PAGE.width, PAGE.height]);
  /** Height of the next line, from the bottom of the page. */
  private y = PAGE.height - this.margin;

  constructor(
    private library: Library, private pdf: PDFDocument, private regular: PDFFont, private bold: PDFFont,
    private scale: number, private compact: boolean
  ) {}

  write(draft: CvDraft): void {
    const left = this.margin;
    if (draft.name) {
      this.paragraph([{ text: draft.name, style: { font: this.bold, size: 22 * this.scale, color: this.dark } }], left);
    }
    if (draft.title) {
      this.paragraph([{ text: draft.title, style: { font: this.bold, size: 12 * this.scale, color: this.accent } }], left);
    }
    this.contacts(draft.contacts);

    for (const section of draft.sections) {
      this.title(section.title);
      if (section.kind === 'skills' && this.compact) {
        this.skills(section.lines);
      } else {
        joinEntries(section.lines).forEach((line, i) => this.line(line, i > 0));
      }
    }
  }

  private contacts(contacts: string[]): void {
    const style: Style = { ...this.body, size: 9.5 * this.scale, color: this.grey };
    const separator = '  |  ';
    let x = this.margin;
    this.y -= style.size * 1.5;
    contacts.map(contact => this.safe(contact)).filter(Boolean).forEach(text => {
      const width = style.font.widthOfTextAtSize(text, style.size);
      if (x > this.margin && x + style.font.widthOfTextAtSize(separator, style.size) + width > this.right) {
        x = this.margin;
        this.y -= style.size * 1.45;
      } else if (x > this.margin) {
        this.page.drawText(separator, { x, y: this.y, ...style });
        x += style.font.widthOfTextAtSize(separator, style.size);
      }
      const email = text.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/)?.[0];
      const address = email ? `mailto:${email}` : isLink(text) ? (/^https?:/i.test(text) ? text : `https://${text}`) : '';
      this.page.drawText(text, { x, y: this.y, ...style, color: address ? this.accent : style.color });
      if (address) {
        this.link(address, x, width, style.size);
      }
      x += width;
    });
  }

  private title(text: string): void {
    const size = 11.5 * this.scale;
    // A title never stays alone at the bottom of a page.
    this.space(size * 4);
    this.y -= size * 0.85;
    this.paragraph([{ text: text.toUpperCase(), style: { font: this.bold, size, color: this.accent } }], this.margin);
    this.y -= size * 0.42;
    this.page.drawLine({
      start: { x: this.margin, y: this.y }, end: { x: this.right, y: this.y }, thickness: 0.8, color: this.accent, opacity: 0.45
    });
    this.y -= size * 0.12;
  }

  /** Each category and its lines, in one paragraph. */
  private skills(lines: DraftLine[]): void {
    const groups: DraftLine[][] = [];
    lines.forEach(line => {
      if (line.kind === 'entry' || groups.length === 0 || groups[groups.length - 1][0].kind !== 'entry') {
        groups.push([line]);
      } else {
        groups[groups.length - 1].push(line);
      }
    });
    for (const [first, ...others] of groups) {
      if (others.length === 0) {
        this.line(first, false);
      } else {
        const content = others.map(({ text }) => text.replace(/\.$/, '')).join(' ; ');
        this.paragraph([{ text: `${first.text} : `, style: this.strong }, { text: content, style: this.body }], this.margin);
      }
    }
  }

  private line(line: DraftLine, spaced: boolean): void {
    const { size } = this.body;
    const indent = line.kind === 'bullet' ? 11 * this.scale : 0;
    let right = this.right;

    if (line.kind === 'entry' && spaced) {
      this.y -= size * 0.28;
    }
    this.space(size * (line.kind === 'entry' ? 3 : 1.4));
    if (line.date) {
      const date = this.safe(line.date);
      const width = this.regular.widthOfTextAtSize(date, size);
      this.page.drawText(date, { x: this.right - width, y: this.y - size * this.leading, ...this.body, color: this.grey });
      right -= width + 14;
    }
    if (line.kind === 'bullet') {
      this.page.drawText('\u2022', { x: this.margin + 1, y: this.y - size * this.leading, ...this.body, color: this.accent });
    }
    const { label, content } = splitLabel(line);
    this.paragraph([
      { text: label, style: this.strong },
      { text: content, style: line.kind === 'entry' ? this.strong : this.body }
    ], this.margin + indent, right);
  }

  /** Writes texts one after the other and goes to the next line when a word does not fit. */
  private paragraph(parts: { text: string; style: Style }[], left: number, right = this.right): void {
    const height = Math.max(...parts.map(({ style }) => style.size)) * this.leading;
    let x = left;
    this.y -= height;
    for (const { text, style } of parts) {
      let run = '';
      let start = x;
      const flush = () => {
        if (run.trim()) {
          this.page.drawText(run, { x: start, y: this.y, ...style });
        }
        run = '';
      };
      // The spaces stay with the word before them.
      for (const word of this.safe(text).match(/\S+\s*/g) ?? []) {
        if (x > left && x + style.font.widthOfTextAtSize(word.trimEnd(), style.size) > right) {
          flush();
          this.space(height);
          this.y -= height;
          x = start = left;
        }
        run += word;
        x += style.font.widthOfTextAtSize(word, style.size);
      }
      flush();
    }
  }

  /** Starts a new page when there is not enough room. */
  private space(height: number): void {
    if (this.y - height < this.margin * 0.8) {
      this.page = this.pdf.addPage([PAGE.width, PAGE.height]);
      this.y = PAGE.height - this.margin;
    }
  }

  private link(address: string, x: number, width: number, size: number): void {
    const { context } = this.pdf;
    this.page.node.addAnnot(context.register(context.obj({
      Type: 'Annot', Subtype: 'Link', Rect: [x, this.y - 2, x + width, this.y + size], Border: [0, 0, 0],
      A: { Type: 'Action', S: 'URI', URI: this.library.PDFString.of(address) }
    })));
  }

  /** Keeps the letters that the font knows, and remembers the others. */
  private safe(text: string): string {
    return [...text.normalize('NFC')].map(letter => {
      const known = REPLACEMENTS[letter] ?? letter;
      if ([...known].every(part => this.letters.has(part.codePointAt(0)!))) {
        return known;
      }
      if (letter.trim()) {
        this.lost.add(letter);
      }
      return '';
    }).join('');
  }
}

/** A job and its company, written on two lines, become one entry. */
function joinEntries(lines: DraftLine[]): DraftLine[] {
  return lines.reduce<DraftLine[]>((joined, line) => {
    const last = joined[joined.length - 1];
    if (last?.kind === 'entry' && line.kind === 'entry' && !(last.date && line.date) && !last.text.includes(' | ')) {
      return [...joined.slice(0, -1), { ...last, text: `${last.text} | ${line.text}`, date: last.date ?? line.date }];
    }
    return [...joined, line];
  }, []);
}
