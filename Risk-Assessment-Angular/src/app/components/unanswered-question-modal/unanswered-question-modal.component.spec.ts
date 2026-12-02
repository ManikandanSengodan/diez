import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UnansweredQuestionModalComponent } from './unanswered-question-modal.component';

describe('UnansweredQuestionModalComponent', () => {
  let component: UnansweredQuestionModalComponent;
  let fixture: ComponentFixture<UnansweredQuestionModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ UnansweredQuestionModalComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(UnansweredQuestionModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
