import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EnforcementSelectComponent } from './enforcement-select.component';

describe('EnforcementSelectComponent', () => {
  let component: EnforcementSelectComponent;
  let fixture: ComponentFixture<EnforcementSelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ EnforcementSelectComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EnforcementSelectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
