import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { MascotasService } from './mascotas.service';

describe('MascotasService', () => {
  let service: MascotasService;
  let httpClient: { post: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    localStorage.clear();
    httpClient = { post: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        MascotasService,
        { provide: HttpClient, useValue: httpClient }
      ]
    });
    service = TestBed.inject(MascotasService);
  });

  it('persists likes per user and toggles them off', () => {
    expect(service.alternarFavorito(12, 4)).toBe(true);
    expect(service.esFavorita(12, 4)).toBe(true);
    expect(service.esFavorita(12, 5)).toBe(false);

    expect(service.alternarFavorito(12, 4)).toBe(false);
    expect(service.esFavorita(12, 4)).toBe(false);
  });

  it('resolves uploaded image paths against the upload API URL', () => {
    httpClient.post.mockReturnValue(of({
      exito: true,
      url: '/petmatch/api/uploads/pet.jpg'
    }));

    let uploadedUrl = '';
    service.subirImagen(new File(['image'], 'pet.jpg', { type: 'image/jpeg' }))
      .subscribe(res => uploadedUrl = res.url);

    expect(uploadedUrl).toBe(
      new URL('/petmatch/api/uploads/pet.jpg', `${window.location.protocol}//${window.location.hostname}`).toString()
    );
  });

  it('does not report a failed database write as a saved sighting', () => {
    httpClient.post.mockReturnValue(throwError(() => ({
      error: { mensaje: 'DB unavailable' }
    })));

    let response: { exito: boolean; mensaje?: string } | undefined;
    service.crearAvistamiento({
      nombre_animal: 'Luna',
      especie: 'Gato',
      descripcion: 'Prueba',
      ubicacion: 'Bogotá',
      tipo_reporte: 'encontrado',
      es_anonimo: false
    }).subscribe(res => response = res);

    expect(response?.exito).toBe(false);
    expect(response?.mensaje).toBe('DB unavailable');
    expect(localStorage.getItem('petmatch_avistamientos')).toBeNull();
  });
});
