import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EnforcementDetailComponent } from './enforcement-detail.component';

describe('EnforcementDetailComponent', () => {
  let component: EnforcementDetailComponent;
  let fixture: ComponentFixture<EnforcementDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ EnforcementDetailComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EnforcementDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
