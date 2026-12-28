import { Component, Input } from '@angular/core';

/** The match between an offer and the candidate, as a ring. Its size follows the font size. */
@Component({
  selector: 'app-score-ring',
  templateUrl: './score-ring.component.html',
  styleUrls: ['./score-ring.component.css']
})
export class ScoreRingComponent {
  /** From 0 to 100. */
  @Input({ required: true }) score = 0;
}
