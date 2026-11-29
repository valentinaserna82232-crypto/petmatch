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

  function fechaHaceAnios(anios: number): string {
    const fecha = new Date();
    fecha.setFullYear(fecha.getFullYear() - anios);
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
  }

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
    component.departamento = 'Antioquia';
    component.barrioVereda = 'Centro';
    component.direccionVia = 'Calle 1';
    component.numeroDomicilio = '12-34';
    component.form = {
      ...component.form,
      nombres: 'Valentina Blandon',
      documento: '12345678',
      telefono: '3001234567',
      correo: 'valentina@example.com',
      direccion: 'Calle 1',
      ciudad: 'Medellin',
      fecha_nacimiento: fechaHaceAnios(30)
    };
  });

  it('does not continue with a 9-digit document', () => {
    component.form.documento = '123456789';

    component.siguiente();

    expect(component.paso).toBe(1);
    expect(component.errorMsg).toContain('8 o 10 dígitos');
  });

  it('does not continue with a document starting with zero', () => {
    component.form.documento = '0012345678';

    component.siguiente();

    expect(component.paso).toBe(1);
    expect(component.errorMsg).toContain('no puede comenzar con cero');
  });

  it('does not continue with an invalid cellphone number', () => {
    component.form.telefono = '31';

    component.siguiente();

    expect(component.paso).toBe(1);
    expect(component.errorMsg).toContain('celular colombiano');
  });

  it('does not continue when the applicant is under 18', () => {
    component.form.fecha_nacimiento = fechaHaceAnios(17);

    component.siguiente();

    expect(component.paso).toBe(1);
    expect(component.errorMsg).toContain('solo las personas mayores de 18 años');
  });

  it('requires a valid non-future date of birth', () => {
    component.form.fecha_nacimiento = '';
    component.siguiente();
    expect(component.paso).toBe(1);
    expect(component.errorMsg).toBe('La fecha de nacimiento es obligatoria.');

    const mañana = new Date();
    mañana.setDate(mañana.getDate() + 1);
    component.form.fecha_nacimiento = `${mañana.getFullYear()}-${String(mañana.getMonth() + 1).padStart(2, '0')}-${String(mañana.getDate()).padStart(2, '0')}`;
    component.siguiente();
    expect(component.paso).toBe(1);
    expect(component.errorMsg).toBe('La fecha de nacimiento no puede ser futura.');
  });

  it('allows rural addresses without street or apartment fields', () => {
    component.tipoZona = 'rural';
    component.barrioVereda = 'Vereda La Playa';
    component.numeroFinca = 'Finca 12';
    component.form.telefono = '3001234567';

    component.siguiente();

    expect(component.paso).toBe(2);
    expect(component.form.direccion).toContain('Vereda: Vereda La Playa');
    expect(component.form.direccion).toContain('Finca: Finca 12');
    expect(component.form.direccion).not.toContain('Dirección:');
  });

  it.each([
    ['12345678', '3001234567'],
    ['1234567890', '+57 3001234567']
  ])('continues with valid document %s and cellphone', (documento, telefono) => {
    component.form.documento = documento;
    component.form.telefono = telefono;
    component.siguiente();

    expect(component.paso).toBe(2);
  });
});
