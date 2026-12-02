import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ExecutorDashboardComponent } from './executor-dashboard.component';

describe('ExecutorDashboardComponent', () => {
  let component: ExecutorDashboardComponent;
  let fixture: ComponentFixture<ExecutorDashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ExecutorDashboardComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ExecutorDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
