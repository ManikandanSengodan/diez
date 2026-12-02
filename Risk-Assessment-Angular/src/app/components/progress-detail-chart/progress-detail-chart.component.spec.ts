import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProgressDetailChartComponent } from './progress-detail-chart.component';

describe('ProgressDetailChartComponent', () => {
  let component: ProgressDetailChartComponent;
  let fixture: ComponentFixture<ProgressDetailChartComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ProgressDetailChartComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProgressDetailChartComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
