import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RatSelectComponent } from './rat-select.component';

describe('RatSelectComponent', () => {
  let component: RatSelectComponent;
  let fixture: ComponentFixture<RatSelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RatSelectComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RatSelectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
