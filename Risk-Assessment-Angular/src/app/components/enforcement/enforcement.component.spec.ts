import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EnforcementComponent } from './enforcement.component';

describe('EnforcementComponent', () => {
  let component: EnforcementComponent;
  let fixture: ComponentFixture<EnforcementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ EnforcementComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EnforcementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
