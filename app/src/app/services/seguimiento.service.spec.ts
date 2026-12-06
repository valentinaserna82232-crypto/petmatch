import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Adopcion, SeguimientoService } from './seguimiento.service';

describe('SeguimientoService schedule merging', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('sends session cookies with protected adoption list requests', () => {
    const http = { get: vi.fn().mockReturnValue(of([])) };
    TestBed.configureTestingModule({
      providers: [
        SeguimientoService,
        { provide: HttpClient, useValue: http }
      ]
    });

    const service = TestBed.inject(SeguimientoService);
    service.obtenerAdopcionesDeUsuario(4).subscribe();
    service.obtenerTodasLasAdopciones().subscribe();

    expect(http.get).toHaveBeenNthCalledWith(1, expect.any(String), { withCredentials: true });
    expect(http.get).toHaveBeenNthCalledWith(2, expect.any(String), { withCredentials: true });
    expect(http.get).toHaveBeenNthCalledWith(3, expect.any(String), { withCredentials: true });
  });

  it('sends session cookies with admin adoption mutations', () => {
    const http = {
      get: vi.fn().mockReturnValue(of([])),
      post: vi.fn().mockReturnValue(of({ exito: true }))
    };
    TestBed.configureTestingModule({
      providers: [
        SeguimientoService,
        { provide: HttpClient, useValue: http }
      ]
    });

    const service = TestBed.inject(SeguimientoService);
    service.aprobarSolicitud(21).subscribe();

    expect(http.post).toHaveBeenCalledWith(
      expect.any(String),
      { solicitud_id: 21 },
      { withCredentials: true }
    );
  });

  it('keeps the backend follow-up date instead of stale local pending dates', () => {
    const adoption: Adopcion = {
      id: 21,
      mascota_id: 8,
      mascota: { id: 8, nombre: 'Luna', especie: 'Gato', descripcion: '', ubicacion: '', imagen: '' },
      usuario_id: 4,
      fecha_solicitud: '2026-11-01',
      fecha_entrega: '2026-11-26',
      estado_general: 'Aprobada',
      seguimientos: [{
        id: 31,
        adopcion_id: 21,
        tipo: 30,
        fecha_programada: '2026-12-09',
        estado: 'Pendiente'
      }]
    };
    const http = {
      get: vi.fn()
        .mockReturnValueOnce(of([]))
        .mockReturnValueOnce(of([{
          ...adoption,
          seguimientos: [{
            ...adoption.seguimientos[0],
            fecha_programada: '2026-12-26'
          }]
        }]))
    };
    localStorage.setItem('petmatch_adopciones', JSON.stringify([adoption]));
    TestBed.configureTestingModule({
      providers: [
        SeguimientoService,
        { provide: HttpClient, useValue: http }
      ]
    });

    const service = TestBed.inject(SeguimientoService);
    let result: Adopcion[] = [];
    service.obtenerAdopcionesDeUsuario(4).subscribe(data => result = data);

    expect(result[0].seguimientos[0].fecha_programada).toBe('2026-12-26');
  });

  it('hides legacy follow-ups until delivery is confirmed', () => {
    const adoption: Adopcion = {
      id: 21,
      mascota_id: 8,
      mascota: { id: 8, nombre: 'Luna', especie: 'Gato', descripcion: '', ubicacion: '', imagen: '' },
      usuario_id: 4,
      fecha_solicitud: '2026-11-01',
      estado_general: 'Aprobada',
      seguimientos: [{
        id: 31,
        adopcion_id: 21,
        tipo: 7,
        fecha_programada: '2026-11-08',
        estado: 'Pendiente'
      }]
    };
    const http = {
      get: vi.fn()
        .mockReturnValueOnce(of([]))
        .mockReturnValueOnce(of([{ ...adoption, seguimientos: [] }]))
    };
    localStorage.setItem('petmatch_adopciones', JSON.stringify([adoption]));
    TestBed.configureTestingModule({
      providers: [
        SeguimientoService,
        { provide: HttpClient, useValue: http }
      ]
    });

    const service = TestBed.inject(SeguimientoService);
    let result: Adopcion[] = [];
    service.obtenerAdopcionesDeUsuario(4).subscribe(data => result = data);

    expect(result[0].seguimientos).toEqual([]);
  });
});
