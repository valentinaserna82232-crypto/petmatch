import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ModalController } from '@ionic/angular';
import { Router } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../services/auth.service';
import { RedAyudaService } from '../services/red-ayuda.service';
import { RedAyudaPage } from './red-ayuda.page';

describe('RedAyudaPage session verification', () => {
  let fixture: ComponentFixture<RedAyudaPage>;
  let component: RedAyudaPage;
  let sesionVerificada: boolean;
  let esAdmin: boolean;
  let sesionVerificadaSubject: BehaviorSubject<boolean>;
  let listar: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    sesionVerificada = false;
    esAdmin = true;
    sesionVerificadaSubject = new BehaviorSubject(false);
    listar = vi.fn().mockReturnValue(of([]));

    TestBed.configureTestingModule({
      imports: [RedAyudaPage],
      providers: [
        {
          provide: AuthService,
          useValue: {
            sesionVerificada$: sesionVerificadaSubject.asObservable(),
            get sesionVerificada() { return sesionVerificada; },
            get esAdmin() { return esAdmin; }
          }
        },
        { provide: RedAyudaService, useValue: { listar } },
        { provide: ModalController, useValue: {} },
        { provide: Router, useValue: { navigate: vi.fn() } }
      ]
    });

    fixture = TestBed.createComponent(RedAyudaPage);
    component = fixture.componentInstance;
  });

  it('does not request the admin catalog using an unverified cached role', () => {
    component.ngOnInit();

    expect(listar).not.toHaveBeenCalled();

    esAdmin = false;
    sesionVerificada = true;
    sesionVerificadaSubject.next(true);

    expect(listar).toHaveBeenCalledWith(false);
  });

  it('requests the admin catalog after the server verifies the admin session', () => {
    component.ngOnInit();

    expect(listar).not.toHaveBeenCalled();

    sesionVerificada = true;
    sesionVerificadaSubject.next(true);

    expect(listar).toHaveBeenCalledWith(true);
  });
});
