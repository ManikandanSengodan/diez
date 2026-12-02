import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RatLoaderComponent } from './rat-loader.component';

describe('RatLoaderComponent', () => {
  let component: RatLoaderComponent;
  let fixture: ComponentFixture<RatLoaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RatLoaderComponent ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RatLoaderComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
