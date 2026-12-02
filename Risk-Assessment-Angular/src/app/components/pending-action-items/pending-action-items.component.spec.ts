import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PendingActionItemsComponent } from './pending-action-items.component';

describe('PendingActionItemsComponent', () => {
  let component: PendingActionItemsComponent;
  let fixture: ComponentFixture<PendingActionItemsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ PendingActionItemsComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PendingActionItemsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
