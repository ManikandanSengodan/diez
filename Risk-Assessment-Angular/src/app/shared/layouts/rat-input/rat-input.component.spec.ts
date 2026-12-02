import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RatInputComponent } from './rat-input.component';

describe('RatInputComponent', () => {
  let component: RatInputComponent;
  let fixture: ComponentFixture<RatInputComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RatInputComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RatInputComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
