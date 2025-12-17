import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NuevainspeccionPage } from './nuevainspeccion.page';

describe('NuevainspeccionPage', () => {
  let component: NuevainspeccionPage;
  let fixture: ComponentFixture<NuevainspeccionPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(NuevainspeccionPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
