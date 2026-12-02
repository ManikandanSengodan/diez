import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RatButtonComponent } from './rat-button.component';

describe('RatButtonComponent', () => {
  let component: RatButtonComponent;
  let fixture: ComponentFixture<RatButtonComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RatButtonComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RatButtonComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
