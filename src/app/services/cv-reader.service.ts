import { Injectable } from '@angular/core';
import { Observable, map, of, switchMap } from 'rxjs';

import { Cv } from '../models/career.models';
import { hasReadableText } from './cv-content';
import { CvDraft } from './cv-draft';
import { parseCv } from './cv-parser';
import { CvService } from './cv.service';
import { PdfService } from './pdf.service';

/** Gives the parts of a stored CV. The answer is undefined when the file has no text. */
@Injectable({ providedIn: 'root' })
export class CvReaderService {
  constructor(private cvService: CvService, private pdf: PdfService) {}

  read(cv: Cv): Observable<CvDraft | undefined> {
    if (!hasReadableText(cv)) {
      return of(undefined);
    }
    return this.cvService.getFile(cv).pipe(
      switchMap(file => this.pdf.readLayout(file)),
      map(({ pages, urls }) => parseCv(pages, urls))
    );
  }
}
