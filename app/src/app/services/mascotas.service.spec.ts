import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { defer, of, throwError } from 'rxjs';
import { describe, expect, it, beforeEach, vi } from 'vitest';
import { MascotasService } from './mascotas.service';

describe('MascotasService', () => {
  let service: MascotasService;
  let httpClient: {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
    request: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    localStorage.clear();
    httpClient = { get: vi.fn(), post: vi.fn(), delete: vi.fn(), request: vi.fn() };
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

  it('clears notification data when there is no authenticated user', () => {
    httpClient.get.mockReturnValue(of({
      exito: true,
      notificaciones: [{
        id: 1,
        usuario_id: 7,
        animal_id: 12,
        tipo: 'solicitud_aprobada',
        titulo: 'Solicitud aprobada',
        mensaje: 'Tu solicitud fue aprobada.',
        fecha_hora: '2026-12-05 12:00:00',
        leida: false
      }],
      no_leidas: 1
    }));

    service.obtenerNotificaciones(7).subscribe();
    service.obtenerNotificaciones(0).subscribe();

    let notificaciones: unknown[] = [];
    let noLeidas = -1;
    service.notificaciones$.subscribe(value => notificaciones = value);
    service.conteoNoLeidas$.subscribe(value => noLeidas = value);

    expect(notificaciones).toEqual([]);
    expect(noLeidas).toBe(0);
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

  it('resolves stored upload paths against the PHP host when running on port 4200', () => {
    httpClient.get.mockReturnValue(of([{
      id: 1,
      nombre: 'Caballo',
      especie: 'Caballo',
      descripcion: '',
      ubicacion: '',
      imagen: '/petmatch/api/uploads/caballo.jpg'
    }]));

    let imagen = '';
    service.mascotas$.subscribe(mascotas => {
      imagen = mascotas[0]?.imagen || imagen;
    });
    service.cargarMascotas();

    expect(imagen).toBe(
      `${window.location.protocol}//${window.location.hostname}/petmatch/api/uploads/caballo.jpg`
    );
  });

  it('retries the pet catalogue once after a network-level failure', async () => {
    vi.useFakeTimers();
    try {
      let attempts = 0;
      httpClient.get.mockReturnValue(defer(() => {
        attempts += 1;
        return attempts === 1
          ? throwError(() => ({ status: 0 }))
          : of([{
            id: 1,
            nombre: 'Luna',
            especie: 'Gato',
            descripcion: '',
            ubicacion: '',
            imagen: ''
          }]);
      }));

      service.cargarMascotas();
      await vi.advanceTimersByTimeAsync(1000);

      expect(attempts).toBe(2);
      let mascotas: { nombre: string }[] = [];
      service.mascotas$.subscribe(value => mascotas = value);
      expect(mascotas[0]?.nombre).toBe('Luna');
    } finally {
      vi.useRealTimers();
    }
  });

  it('loads unique custom species from the registered animals', () => {
    httpClient.get.mockReturnValue(of([
      { id: 1, nombre: 'Sol', especie: 'Caballo' },
      { id: 2, nombre: 'Luna', especie: ' Iguana ' },
      { id: 3, nombre: 'Max', especie: 'Iguana' },
      { id: 4, nombre: 'Milo', especie: 'Perro' }
    ]));

    let especies: string[] = [];
    service.obtenerEspeciesRegistradas().subscribe(result => especies = result);

    expect(especies).toEqual(['Caballo', 'Iguana']);
  });

  it('uses cached custom species when the catalogue request fails', () => {
    localStorage.setItem('petmatch_mascotas', JSON.stringify([
      { id: 1, nombre: 'Tortuga', especie: 'Tortuga', descripcion: '', ubicacion: '', imagen: '' }
    ]));
    httpClient.get.mockReturnValue(throwError(() => new Error('API unavailable')));
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    let especies: string[] = [];
    service.obtenerEspeciesRegistradas().subscribe(result => especies = result);

    warning.mockRestore();
    expect(especies).toEqual(['Tortuga']);
  });

  it('normalizes report-case capitalization before applying filters', () => {
    httpClient.get.mockReturnValue(of([{
      id: 7,
      nombre: 'Pato',
      especie: 'Pato',
      tipo_caso: 'Perdido',
      descripcion: '',
      ubicacion: '',
      imagen: ''
    }]));

    let tipoCaso = '';
    service.mascotas$.subscribe(mascotas => {
      tipoCaso = mascotas[0]?.tipo_caso || tipoCaso;
    });
    service.cargarMascotas();

    expect(tipoCaso).toBe('perdido');
  });

  it('loads pets by an explicit status without replacing the active catalogue', () => {
    httpClient.get.mockReturnValue(of([{
      id: 7,
      nombre: 'Luna',
      especie: 'Gato',
      descripcion: '',
      ubicacion: '',
      imagen: '',
      estado: 'Reunido con propietario'
    }]));

    let mascotas: { id: number; estado?: string }[] = [];
    let catalogoLength = -1;
    service.mascotas$.subscribe(catalogo => catalogoLength = catalogo.length);
    service.obtenerMascotasPorEstado('Reunido con propietario').subscribe(result => mascotas = result);

    expect(httpClient.get).toHaveBeenCalledWith(expect.stringContaining('estado=Reunido%20con%20propietario'));
    expect(mascotas.map(mascota => mascota.id)).toEqual([7]);
    expect(catalogoLength).toBe(0);
  });

  it('propagates report refresh errors so the page does not show a false empty state', () => {
    const requestError = new Error('API unavailable');
    httpClient.get.mockReturnValue(throwError(() => requestError));

    let actualError: unknown;
    service.consultarAvistamientos().subscribe({ error: error => actualError = error });

    expect(actualError).toBe(requestError);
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

  it('refreshes database data after an ambiguous animal save failure', () => {
    httpClient.post.mockReturnValue(throwError(() => ({
      error: { mensaje: 'Server returned an invalid response.' }
    })));
    httpClient.get.mockReturnValue(of([]));
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    let response: { exito: boolean } | undefined;
    service.agregarMascota({
      nombre: 'Luna',
      especie: 'Perro',
      descripcion: 'Prueba',
      ubicacion: 'Bogotá',
      imagen: 'https://example.test/luna.jpg'
    }).subscribe(result => response = result);

    error.mockRestore();
    expect(response?.exito).toBe(false);
    expect(httpClient.get).toHaveBeenCalledWith(expect.stringContaining('/mascotas.php?'));
  });

  it('removes reports linked to an animal after its deletion succeeds', () => {
    const reportesIniciales = [
      { id: 8, animal_id: 5, nombre_animal: 'Luna', especie: 'Gato', descripcion: '', ubicacion: '' },
      { id: 9, animal_id: 6, nombre_animal: 'Max', especie: 'Perro', descripcion: '', ubicacion: '' }
    ];
    let reportesServidor = reportesIniciales;
    httpClient.get.mockImplementation((url: string) => url.includes('/avistamientos.php')
      ? of(reportesServidor)
      : of({ total_reportes: 1 }));
    httpClient.delete.mockReturnValue(of({ exito: true }));

    service.obtenerAvistamientos().subscribe();
    reportesServidor = [reportesIniciales[1]];

    let respuesta: { exito: boolean } | undefined;
    service.eliminarMascota(5).subscribe(res => respuesta = res);

    const reportesLocales = JSON.parse(localStorage.getItem('petmatch_avistamientos') || '[]');
    expect(respuesta?.exito).toBe(true);
    expect(reportesLocales.map((reporte: { id: number }) => reporte.id)).toEqual([9]);
  });

  it('does not report a failed sighting deletion as successful', () => {
    httpClient.request.mockReturnValue(throwError(() => ({
      status: 401,
      error: { mensaje: 'Debes iniciar sesión para continuar.' }
    })));

    let respuesta: { exito: boolean; mensaje?: string } | undefined;
    service.eliminarAvistamiento(8, 'animal').subscribe(res => respuesta = res);

    expect(respuesta?.exito).toBe(false);
    expect(respuesta?.mensaje).toBe('Debes iniciar sesión para continuar.');
    expect(httpClient.request).toHaveBeenCalledWith(
      'delete',
      expect.stringContaining('/avistamientos.php'),
      { body: { id: 8, origen: 'animal' } }
    );
  });
});
