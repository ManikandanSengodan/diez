import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EnforcementHistoricalComponent } from './enforcement-historical.component';

describe('EnforcementHistoricalComponent', () => {
  let component: EnforcementHistoricalComponent;
  let fixture: ComponentFixture<EnforcementHistoricalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ EnforcementHistoricalComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EnforcementHistoricalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
