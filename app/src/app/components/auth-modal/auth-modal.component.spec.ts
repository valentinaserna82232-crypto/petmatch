import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModalController } from '@ionic/angular';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../services/auth.service';
import { AuthModalComponent } from './auth-modal.component';

describe('AuthModalComponent age validation', () => {
  let component: AuthModalComponent;
  let fixture: ComponentFixture<AuthModalComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AuthModalComponent],
      providers: [
        { provide: ModalController, useValue: {} },
        { provide: AuthService, useValue: {} }
      ]
    });

    fixture = TestBed.createComponent(AuthModalComponent);
    component = fixture.componentInstance;
    component.esLogin = false;
  });

  function fechaHaceAnios(anios: number): string {
    const fecha = new Date();
    fecha.setFullYear(fecha.getFullYear() - anios);
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
  }

  it('accepts a user who has turned 18', () => {
    component.fechaNacimiento = fechaHaceAnios(18);

    expect(component.fechaNacimientoValida).toBe(true);
  });

  it('rejects a user under 18 with the required message', () => {
    component.fechaNacimiento = fechaHaceAnios(17);

    expect(component.fechaNacimientoValida).toBe(false);
    expect(component.mensajeFechaNacimiento).toBe('Lo sentimos, PetMatch es una plataforma exclusiva para mayores de 18 años');
  });

  it('rejects future dates', () => {
    const mañana = new Date();
    mañana.setDate(mañana.getDate() + 1);
    component.fechaNacimiento = `${mañana.getFullYear()}-${String(mañana.getMonth() + 1).padStart(2, '0')}-${String(mañana.getDate()).padStart(2, '0')}`;

    expect(component.fechaNacimientoValida).toBe(false);
    expect(component.mensajeFechaNacimiento).toBe('La fecha de nacimiento no puede ser futura.');
  });

  it('requires a birth date', () => {
    component.fechaNacimiento = '';

    expect(component.fechaNacimientoValida).toBe(false);
    expect(component.mensajeFechaNacimiento).toBe('La fecha de nacimiento es obligatoria.');
  });
});
