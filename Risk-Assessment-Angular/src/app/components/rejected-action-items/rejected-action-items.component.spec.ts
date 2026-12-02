import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RejectedActionItemsComponent } from './rejected-action-items.component';

describe('RejectedActionItemsComponent', () => {
  let component: RejectedActionItemsComponent;
  let fixture: ComponentFixture<RejectedActionItemsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RejectedActionItemsComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RejectedActionItemsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
