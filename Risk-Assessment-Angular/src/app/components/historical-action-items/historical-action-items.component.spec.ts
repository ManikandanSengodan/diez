import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HistoricalActionItemsComponent } from './historical-action-items.component';

describe('HistoricalActionItemsComponent', () => {
  let component: HistoricalActionItemsComponent;
  let fixture: ComponentFixture<HistoricalActionItemsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ HistoricalActionItemsComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HistoricalActionItemsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
