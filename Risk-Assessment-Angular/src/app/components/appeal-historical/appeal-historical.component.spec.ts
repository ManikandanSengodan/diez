import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AppealHistoricalComponent } from './appeal-historical.component';

describe('AppealHistoricalComponent', () => {
  let component: AppealHistoricalComponent;
  let fixture: ComponentFixture<AppealHistoricalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AppealHistoricalComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AppealHistoricalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
