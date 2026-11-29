import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModalController } from '@ionic/angular';
import { Router } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../services/auth.service';
import { MascotasService, Mascota } from '../services/mascotas.service';
import { SeguimientoService } from '../services/seguimiento.service';
import { InicioPage } from './inicio.page';

describe('InicioPage unavailable section', () => {
  let component: InicioPage;
  let fixture: ComponentFixture<InicioPage>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [InicioPage],
      providers: [
        { provide: MascotasService, useValue: {} },
        { provide: AuthService, useValue: {} },
        { provide: SeguimientoService, useValue: { esMascotaAdoptada: () => false } },
        { provide: ModalController, useValue: {} },
        { provide: Router, useValue: {} }
      ]
    });

    fixture = TestBed.createComponent(InicioPage);
    component = fixture.componentInstance;
  });

  it('shows only animals marked as unavailable', () => {
    const mascotas: Mascota[] = [
      { id: 1, nombre: 'Luna', especie: 'Gato', descripcion: '', ubicacion: '', imagen: '', estado: 'No disponible' },
      { id: 2, nombre: 'Max', especie: 'Perro', descripcion: '', ubicacion: '', imagen: '', estado: 'Disponible para adopción' },
      { id: 3, nombre: 'Milo', especie: 'Perro', descripcion: '', ubicacion: '', imagen: '', estado: 'En proceso de adopción' }
    ];
    component.mascotas = mascotas;
    component.seccionPrincipal = 'no_disponibles';

    expect(component.mascotasFiltradas.map(mascota => mascota.id)).toEqual([1]);
  });
});
