import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QuestionnaireTabsComponent } from './questionnaire-tabs.component';

describe('QuestionnaireTabsComponent', () => {
  let component: QuestionnaireTabsComponent;
  let fixture: ComponentFixture<QuestionnaireTabsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ QuestionnaireTabsComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(QuestionnaireTabsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
