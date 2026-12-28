import { Injectable } from '@angular/core';
import { Observable, defer } from 'rxjs';

import { Cv } from '../models/career.models';
import { AuthService } from './auth.service';
import { PdfService } from './pdf.service';

export const MAX_CV_BYTES = 5 * 1024 * 1024;
export const MAX_CV_COUNT = 6;

const DATABASE = 'careerconnect-demo';
const STORE = 'cvs';

interface StoredCv extends Cv {
  userId: number;
  file: Blob;
}

/**
 * DEMO ONLY: the files stay in this browser (IndexedDB) and are never sent anywhere.
 * HTTP calls can replace the bodies of the public methods later.
 * An error carries a translation key, for example 'cv.errors.type'.
 */
@Injectable({ providedIn: 'root' })
export class CvService {
  constructor(private auth: AuthService, private pdf: PdfService) {}

  /** The CVs of the candidate, the newest first. */
  getCvs(): Observable<Cv[]> {
    return defer(async () => (await this.own()).map(({ file, userId, ...cv }) => cv));
  }

  getFile(cv: Cv): Observable<Blob> {
    return defer(async () => (await this.find(cv)).file);
  }

  /** Checks and reads the file, then keeps it. The first CV becomes the main one. */
  add(file: File): Observable<Cv> {
    return defer(async () => {
      const content = await this.check(file);
      const cv: StoredCv = {
        ...content,
        id: Date.now(),
        userId: this.auth.user!.id,
        name: file.name.replace(/\.pdf$/i, ''),
        isMain: (await this.own()).length === 0,
        file
      };
      await this.write(store => store.put(cv));
      return cv;
    });
  }

  /** Puts a newer file in place of the old one. The name and the main CV do not change. */
  replace(cv: Cv, file: File): Observable<void> {
    return defer(async () => {
      const content = await this.check(file);
      const stored = await this.find(cv);
      await this.write(store => store.put({ ...stored, ...content, file }));
    });
  }

  rename(cv: Cv, name: string): Observable<void> {
    return defer(async () => {
      const stored = await this.find(cv);
      await this.write(store => store.put({ ...stored, name }));
    });
  }

  setMain(cv: Cv): Observable<void> {
    return defer(async () => {
      const own = await this.own();
      await this.write(store => own.forEach(item => store.put({ ...item, isMain: item.id === cv.id })));
    });
  }

  /** When the main CV is deleted, the newest one takes its place. */
  remove(cv: Cv): Observable<void> {
    return defer(async () => {
      const others = (await this.own()).filter(({ id }) => id !== cv.id);
      await this.write(store => {
        store.delete(cv.id);
        if (others.length > 0 && !others.some(({ isMain }) => isMain)) {
          store.put({ ...others[0], isMain: true });
        }
      });
    });
  }

  private async check(file: File) {
    if (file.size === 0) {
      throw new Error('cv.errors.empty');
    }
    if (file.size > MAX_CV_BYTES) {
      throw new Error('cv.errors.size');
    }
    // The name can lie, so the first characters of the file count too.
    const start = await file.slice(0, 1024).text();
    if (!/\.pdf$/i.test(file.name) || !start.includes('%PDF-')) {
      throw new Error('cv.errors.type');
    }

    const now = new Date();
    try {
      return {
        ...await this.pdf.read(file),
        fileName: file.name,
        sizeInBytes: file.size,
        uploadedAt: [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-')
      };
    } catch (error) {
      const locked = (error as Error)?.name === 'PasswordException';
      throw new Error(locked ? 'cv.errors.locked' : 'cv.errors.unreadable');
    }
  }

  // Storage

  private async own(): Promise<StoredCv[]> {
    const all = await this.run<StoredCv[]>('readonly', store => store.getAll());
    return all.filter(({ userId }) => userId === this.auth.user?.id).sort((a, b) => b.id - a.id);
  }

  private async find(cv: Cv): Promise<StoredCv> {
    const stored = (await this.own()).find(({ id }) => id === cv.id);
    if (!stored) {
      throw new Error('cv.errors.storage');
    }
    return stored;
  }

  private async write(action: (store: IDBObjectStore) => void): Promise<void> {
    await this.run<void>('readwrite', store => {
      action(store);
    });
  }

  private async run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest | void): Promise<T> {
    let database: IDBDatabase | undefined;
    try {
      database = await this.open();
      const transaction = database.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      return await new Promise<T>((resolve, reject) => {
        transaction.oncomplete = () => resolve(request?.result);
        transaction.onabort = () => reject(transaction.error);
      });
    } catch (error) {
      console.error('The CVs could not be read or saved', error);
      throw new Error('cv.errors.storage');
    } finally {
      database?.close();
    }
  }

  private open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}
