import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';

import { Skill } from '../../../../models/career.models';
import { SkillGroup } from '../../../../services/cv-parser';

/** The skills read in a CV. The candidate chooses the ones to add to the profile. */
@Component({
  selector: 'app-cv-skills',
  templateUrl: './cv-skills.component.html',
  styleUrls: ['../../dashboard-pages.css', './cv-skills.component.css']
})
export class CvSkillsComponent implements OnChanges {
  @Input({ required: true }) groups: SkillGroup[] = [];
  /** The skills that are already in the profile. */
  @Input({ required: true }) owned: Skill[] = [];
  /** Skills of the profile that the CV does not mention. */
  @Input() absent: string[] = [];

  @Output() added = new EventEmitter<Skill[]>();

  /** Skills of the CV that are not in the profile yet. */
  missing: Skill[] = [];
  total = 0;

  ngOnChanges(): void {
    const all = this.groups.flatMap(({ skills }) => skills);
    this.total = all.length;
    this.missing = all.filter(skill => !this.isOwned(skill));
  }

  isOwned({ name }: Skill): boolean {
    return this.owned.some(skill => skill.name.toLowerCase() === name.toLowerCase());
  }
}
