import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RatMultiselectComponent } from './rat-multiselect.component';

describe('RatMultiselectComponent', () => {
  let component: RatMultiselectComponent;
  let fixture: ComponentFixture<RatMultiselectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RatMultiselectComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RatMultiselectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
