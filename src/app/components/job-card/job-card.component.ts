import { Component, EventEmitter, Input, Output } from '@angular/core';

import { Job } from '../../models/career.models';
import { LanguageService } from '../../services/language.service';
import { timeAgo } from '../../services/job-dates';

@Component({
  selector: 'app-job-card',
  templateUrl: './job-card.component.html',
  styleUrls: ['./job-card.component.css']
})
export class JobCardComponent {
  @Input({ required: true }) job!: Job;
  @Input() saved = false;
  /** The match with the candidate, from 0 to 100. Empty while their skills are unknown. */
  @Input() score: number | null = null;

  @Output() saveToggled = new EventEmitter<void>();
  readonly timeAgo = timeAgo;

  constructor(public language: LanguageService) {}
}
