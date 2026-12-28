import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HeroShapesComponent } from './hero-shapes.component';

describe('HeroShapesComponent', () => {
  let component: HeroShapesComponent;
  let fixture: ComponentFixture<HeroShapesComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [HeroShapesComponent]
    });
    fixture = TestBed.createComponent(HeroShapesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
