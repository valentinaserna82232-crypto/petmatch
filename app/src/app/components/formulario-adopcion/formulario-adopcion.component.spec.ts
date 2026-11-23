import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModalController } from '@ionic/angular';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../services/auth.service';
import { MascotasService } from '../../services/mascotas.service';
import { SeguimientoService } from '../../services/seguimiento.service';
import { FormularioAdopcionComponent } from './formulario-adopcion.component';

describe('FormularioAdopcionComponent', () => {
  let component: FormularioAdopcionComponent;
  let fixture: ComponentFixture<FormularioAdopcionComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [FormularioAdopcionComponent],
      providers: [
        { provide: ModalController, useValue: {} },
        { provide: AuthService, useValue: { usuarioActual: null } },
        { provide: SeguimientoService, useValue: {} },
        { provide: MascotasService, useValue: {} }
      ]
    });

    fixture = TestBed.createComponent(FormularioAdopcionComponent);
    component = fixture.componentInstance;
    component.form = {
      ...component.form,
      nombres: 'Valentina Blandon',
      documento: '12345678',
      telefono: '3001234567',
      correo: 'valentina@example.com',
      direccion: 'Calle 1',
      ciudad: 'Medellin',
      edad: '30'
    };
  });

  it('does not continue with a 9-digit document', () => {
    component.form.documento = '123456789';

    component.siguiente();

    expect(component.paso).toBe(1);
    expect(component.errorMsg).toContain('8 o 10 dígitos');
  });

  it('does not continue with an invalid cellphone number', () => {
    component.form.telefono = '31';

    component.siguiente();

    expect(component.paso).toBe(1);
    expect(component.errorMsg).toContain('celular colombiano');
  });

  it.each([
    ['12345678', '3001234567'],
    ['0012345678', '+57 3001234567']
  ])('continues with valid document %s and cellphone', (documento, telefono) => {
    component.form.documento = documento;
    component.form.telefono = telefono;
    component.siguiente();

    expect(component.paso).toBe(2);
  });
});
