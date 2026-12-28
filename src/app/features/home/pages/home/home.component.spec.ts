import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { TranslateModule } from '@ngx-translate/core';

import { isInternship } from '../../../../models/career.models';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;

  beforeEach(() => {
    localStorage.removeItem('careerconnect-saved-jobs');
    TestBed.configureTestingModule({
      imports: [RouterTestingModule, TranslateModule.forRoot()],
      declarations: [HomeComponent],
      schemas: [NO_ERRORS_SCHEMA]
    });
    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should show six jobs at first', () => {
    expect(fixture.nativeElement.querySelectorAll('app-job-card').length).toBe(6);
  });

  it('should filter the jobs by category', () => {
    component.setCategory('internship');
    expect(component.matches.every(({ job }) => isInternship(job))).toBeTrue();
  });

  it('should open the search page with the typed text', () => {
    const navigate = spyOn(TestBed.inject(Router), 'navigate');
    component.searchTerm = 'angular';
    component.search();
    expect(navigate).toHaveBeenCalledWith(['/jobs'], { queryParams: { q: 'angular', city: null } });
  });

  it('should save a job and remove it', () => {
    const { job } = component.matches[0];

    component.jobService.toggleSaved(job);
    expect(component.jobService.isSaved(job)).toBeTrue();

    component.jobService.toggleSaved(job);
    expect(component.jobService.isSaved(job)).toBeFalse();
  });
});
