import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RequestUserAccessComponent } from './request-user-access.component';

describe('RequestUserAccessComponent', () => {
  let component: RequestUserAccessComponent;
  let fixture: ComponentFixture<RequestUserAccessComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RequestUserAccessComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RequestUserAccessComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
