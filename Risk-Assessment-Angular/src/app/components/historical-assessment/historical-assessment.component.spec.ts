import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HistoricalAssessmentComponent } from './historical-assessment.component';

describe('HistoricalAssessmentComponent', () => {
  let component: HistoricalAssessmentComponent;
  let fixture: ComponentFixture<HistoricalAssessmentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ HistoricalAssessmentComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HistoricalAssessmentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
