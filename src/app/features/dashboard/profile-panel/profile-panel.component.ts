import { Component, EventEmitter, HostBinding, Input, Output } from '@angular/core';

import { Skill, User } from '../../../models/career.models';

type Level = NonNullable<Skill['level']>;

const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];
const SUGGESTION_COUNT = 7;

/** The skills and the main facts of the profile. The parent page saves the changes. */
@Component({
  selector: 'app-profile-panel',
  templateUrl: './profile-panel.component.html',
  styleUrls: ['../dashboard-pages.css', './profile-panel.component.css']
})
export class ProfilePanelComponent {
  @Input({ required: true }) user!: User;
  /** Skills requested by the offers and missing from the profile. */
  @Input() suggestions: string[] = [];

  /** Hides the main facts, for the profile page that already has them. */
  @HostBinding('class.skills-only') @Input() skillsOnly = false;

  @Output() changed = new EventEmitter<Partial<User>>();

  newSkill = '';

  get quickSuggestions(): string[] {
    return this.suggestions.slice(0, SUGGESTION_COUNT);
  }

  level(skill: Skill): Level {
    return skill.level ?? 'intermediate';
  }

  /** Number of bars to fill, from 1 to 3. */
  levelNumber(skill: Skill): number {
    return LEVELS.indexOf(this.level(skill)) + 1;
  }

  add(text: string): void {
    const typed = text.trim();
    // Keeps the usual spelling, for example "Angular" for "angular".
    const name = this.suggestions.find(skill => skill.toLowerCase() === typed.toLowerCase()) ?? typed;
    const known = this.user.skills.some(skill => skill.name.toLowerCase() === name.toLowerCase());

    this.newSkill = '';
    if (name && !known) {
      this.changed.emit({ skills: [...this.user.skills, { name, level: 'beginner' }] });
    }
  }

  remove(skill: Skill): void {
    this.changed.emit({ skills: this.user.skills.filter(other => other !== skill) });
  }

  /** Beginner, then intermediate, then advanced, then beginner again. */
  changeLevel(skill: Skill): void {
    const level = LEVELS[this.levelNumber(skill) % LEVELS.length];
    this.changed.emit({ skills: this.user.skills.map(other => other === skill ? { ...skill, level } : other) });
  }

  setText(field: 'headline' | 'location', value: string): void {
    this.changed.emit({ [field]: value.trim() });
  }

  trackByName(_index: number, skill: Skill): string {
    return skill.name;
  }
}
