import { HttpClient } from '@angular/common/http';
import { ModalController } from '@ionic/angular';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';

describe('AuthService session verification', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('propagates an authorization error when listing users', () => {
    const authorizationError = { status: 401 };
    const httpClient = {
      post: vi.fn()
        .mockReturnValueOnce(of({ valido: false, usuario: null }))
        .mockReturnValueOnce(throwError(() => authorizationError))
    };

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: HttpClient, useValue: httpClient },
        { provide: ModalController, useValue: {} }
      ]
    });

    const service = TestBed.inject(AuthService);
    let receivedError: unknown;

    service.obtenerUsuarios().subscribe({ error: error => receivedError = error });

    expect(receivedError).toBe(authorizationError);
  });
});
