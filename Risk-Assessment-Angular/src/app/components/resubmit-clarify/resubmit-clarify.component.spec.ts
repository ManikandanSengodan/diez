import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ResubmitClarifyComponent } from './resubmit-clarify.component';

describe('ResubmitClarifyComponent', () => {
  let component: ResubmitClarifyComponent;
  let fixture: ComponentFixture<ResubmitClarifyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ResubmitClarifyComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ResubmitClarifyComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
