import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FinesHistoricalComponent } from './fines-historical.component';

describe('FinesHistoricalComponent', () => {
  let component: FinesHistoricalComponent;
  let fixture: ComponentFixture<FinesHistoricalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FinesHistoricalComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FinesHistoricalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
