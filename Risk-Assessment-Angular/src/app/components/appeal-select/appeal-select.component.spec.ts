import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AppealSelectComponent } from './appeal-select.component';

describe('FinesSelectComponent', () => {
  let component: AppealSelectComponent;
  let fixture: ComponentFixture<AppealSelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AppealSelectComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AppealSelectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
