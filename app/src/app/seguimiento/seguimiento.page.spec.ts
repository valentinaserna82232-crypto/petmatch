import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModalController } from '@ionic/angular';
import { BehaviorSubject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../services/auth.service';
import { MascotasService } from '../services/mascotas.service';
import { SeguimientoService } from '../services/seguimiento.service';
import { SeguimientoPage } from './seguimiento.page';

describe('SeguimientoPage session verification', () => {
  let fixture: ComponentFixture<SeguimientoPage>;
  let component: SeguimientoPage;
  let sesionVerificada: boolean;
  let sesionVerificadaSubject: BehaviorSubject<boolean>;
  let obtenerAdopcionesDeUsuario: ReturnType<typeof vi.fn>;
  let obtenerTodasLasAdopciones: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    sesionVerificada = false;
    sesionVerificadaSubject = new BehaviorSubject(false);
    obtenerAdopcionesDeUsuario = vi.fn().mockReturnValue(of([]));
    obtenerTodasLasAdopciones = vi.fn().mockReturnValue(of([]));

    TestBed.configureTestingModule({
      imports: [SeguimientoPage],
      providers: [
        {
          provide: AuthService,
          useValue: {
            sesionVerificada$: sesionVerificadaSubject.asObservable(),
            get sesionVerificada() { return sesionVerificada; },
            usuarioActual: { id: 4, rol: 'admin' },
            esAdmin: true
          }
        },
        {
          provide: SeguimientoService,
          useValue: { obtenerAdopcionesDeUsuario, obtenerTodasLasAdopciones }
        },
        { provide: MascotasService, useValue: {} },
        { provide: ModalController, useValue: {} }
      ]
    });

    fixture = TestBed.createComponent(SeguimientoPage);
    component = fixture.componentInstance;
  });

  it('waits for server session verification before loading adoption requests', () => {
    component.vistaActual = 'admin-solicitudes';
    component.ionViewWillEnter();

    expect(obtenerAdopcionesDeUsuario).not.toHaveBeenCalled();
    expect(obtenerTodasLasAdopciones).not.toHaveBeenCalled();

    sesionVerificada = true;
    sesionVerificadaSubject.next(true);

    expect(obtenerAdopcionesDeUsuario).toHaveBeenCalledWith(4);
    expect(obtenerTodasLasAdopciones).toHaveBeenCalledOnce();
  });
});
