import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CommentHistoryModalComponent } from './comment-history-modal.component';

describe('CommentHistoryModalComponent', () => {
  let component: CommentHistoryModalComponent;
  let fixture: ComponentFixture<CommentHistoryModalComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ CommentHistoryModalComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CommentHistoryModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
