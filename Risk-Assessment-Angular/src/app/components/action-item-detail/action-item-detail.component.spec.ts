import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ActionItemDetailComponent } from './action-item-detail.component';

describe('ActionItemDetailComponent', () => {
  let component: ActionItemDetailComponent;
  let fixture: ComponentFixture<ActionItemDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ActionItemDetailComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ActionItemDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
