import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ResubmitCheckerComponent } from './resubmit-checker.component';

describe('ResubmitCheckerComponent', () => {
  let component: ResubmitCheckerComponent;
  let fixture: ComponentFixture<ResubmitCheckerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ResubmitCheckerComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ResubmitCheckerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
