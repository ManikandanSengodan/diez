import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FinesSelectComponent } from './fines-select.component';

describe('FinesSelectComponent', () => {
  let component: FinesSelectComponent;
  let fixture: ComponentFixture<FinesSelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ FinesSelectComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FinesSelectComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
