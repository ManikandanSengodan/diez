import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FinesDetailComponent } from './fines-detail.component';

describe('EnforcementDetailComponent', () => {
  let component: FinesDetailComponent;
  let fixture: ComponentFixture<FinesDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FinesDetailComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FinesDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
