import { AfterViewInit, Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';

import { ApplicationStatus, JobApplication } from '../../../../models/career.models';
import { ApplicationChanges } from '../../../../services/application.service';
import { dateAndTime, longDate } from '../../../../services/job-dates';
import { LanguageService } from '../../../../services/language.service';

/** One application in a side window: status, history, interview and notes. The parent saves the changes. */
@Component({
  selector: 'app-application-details',
  templateUrl: './application-details.component.html',
  styleUrls: ['../../dashboard-pages.css', '../../dashboard-kit.css', './application-details.component.css']
})
export class ApplicationDetailsComponent implements AfterViewInit {
  @Input({ required: true }) application!: JobApplication;

  @Output() statusChanged = new EventEmitter<ApplicationStatus>();
  @Output() changed = new EventEmitter<ApplicationChanges>();
  @Output() withdrawn = new EventEmitter<void>();
  @Output() closed = new EventEmitter<void>();

  @ViewChild('dialog') private dialog!: ElementRef<HTMLDialogElement>;

  readonly statuses: ApplicationStatus[] = ['applied', 'review', 'interview', 'accepted', 'rejected'];
  readonly longDate = longDate;
  readonly dateAndTime = dateAndTime;

  confirming = false;
  notesSaved = false;

  constructor(public language: LanguageService) {}

  ngAfterViewInit(): void {
    this.dialog.nativeElement.showModal();
  }

  close(): void {
    this.dialog.nativeElement.close();
  }

  /** A click on the dark background closes the window. */
  onClick(event: MouseEvent): void {
    if (event.target === this.dialog.nativeElement) {
      this.close();
    }
  }

  saveNotes(privateNotes: string): void {
    if (privateNotes !== this.application.privateNotes) {
      this.changed.emit({ privateNotes });
      this.notesSaved = true;
    }
  }
}
