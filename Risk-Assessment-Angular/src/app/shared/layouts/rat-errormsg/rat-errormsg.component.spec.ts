import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RatErrormsgComponent } from './rat-errormsg.component';

describe('RatErrormsgComponent', () => {
  let component: RatErrormsgComponent;
  let fixture: ComponentFixture<RatErrormsgComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RatErrormsgComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RatErrormsgComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
