import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ModalController } from '@ionic/angular';
import { BehaviorSubject, Observable, of, throwError, TimeoutError } from 'rxjs';
import { catchError, tap, timeout } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export interface Usuario {
  id: number;
  nombre: string;
  apellido?: string;
  correo: string;
  telefono?: string;
  ciudad?: string;
  rol: 'admin' | 'usuario';
  estado?: string;
  solicita_admin?: number;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly sesionVerificadaSubject = new BehaviorSubject(false);
  public readonly sesionVerificada$ = this.sesionVerificadaSubject.asObservable();
  private versionEstadoSesion = 0;

  private getBaseUrl(): string {
    const host = window.location.hostname || 'localhost';
    return `${window.location.protocol}//${host}`;
  }
  private apiUrl = this.getBaseUrl() + environment.apiBaseUrl + '/auth.php';

  private usuarioSubject = new BehaviorSubject<Usuario | null>(this.getStoredUser());
  public usuario$: Observable<Usuario | null> = this.usuarioSubject.asObservable();

  constructor(private http: HttpClient, private modalCtrl: ModalController) {
    this.verificarSesion();
  }

  private getStoredUser(): Usuario | null {
    const saved = localStorage.getItem('petmatch_user');
    if (saved) {
      try {
        const user: Usuario = JSON.parse(saved);
        return user;
      } catch (e) {
        console.error(e);
      }
    }
    return null;
  }

  private verificarSesion() {
    const user = this.usuarioSubject.value;
    const versionVerificacion = this.versionEstadoSesion;
    this.http.post<any>(this.apiUrl, { action: 'verify_session' }, { withCredentials: true }).pipe(
      catchError(() => of({ valido: false, usuario: null }))
    ).subscribe(res => {
      if (versionVerificacion !== this.versionEstadoSesion) return;

      if (res?.valido === true && res.usuario) {
        if (res.csrf_token) sessionStorage.setItem('petmatch_csrf_token', res.csrf_token);
        localStorage.setItem('petmatch_user', JSON.stringify(res.usuario));
        this.usuarioSubject.next(res.usuario);
      } else {
        localStorage.removeItem('petmatch_user');
        sessionStorage.removeItem('petmatch_csrf_token');
        this.usuarioSubject.next(null);
        if (user?.rol === 'admin') this.abrirLoginAdmin('Tu sesión de administrador expiró. Ingresa nuevamente.');
      }
      this.sesionVerificadaSubject.next(true);
    });
  }

  private async abrirLoginAdmin(mensaje: string) {
    const { AuthModalComponent } = await import('../components/auth-modal/auth-modal.component');
    const modal = await this.modalCtrl.create({
      component: AuthModalComponent,
      cssClass: 'modal-auth',
      componentProps: { rolSeleccionado: 'admin', errorMensaje: mensaje }
    });
    await modal.present();
  }

  public get usuarioActual(): Usuario | null {
    return this.usuarioSubject.value;
  }

  public get esAdmin(): boolean {
    return this.usuarioSubject.value?.rol === 'admin';
  }

  public get estaAutenticado(): boolean {
    return this.usuarioSubject.value !== null;
  }

  public get sesionVerificada(): boolean {
    return this.sesionVerificadaSubject.value;
  }

  public actualizarUsuarioActual(cambios: Partial<Usuario>) {
    const usuarioActual = this.usuarioSubject.value;
    if (!usuarioActual) return;

    const usuarioActualizado = { ...usuarioActual, ...cambios };
    localStorage.setItem('petmatch_user', JSON.stringify(usuarioActualizado));
    this.usuarioSubject.next(usuarioActualizado);
  }

  public login(correo: string, contrasena: string, rolSolicitado: 'usuario' | 'admin' = 'usuario', pinAdmin: string = ''): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'login', correo, contrasena, rol: rolSolicitado, pin_admin: pinAdmin }, { withCredentials: true }).pipe(
      tap((res: any) => this.guardarSesion(res)),
      catchError(err => {
        console.warn('API Auth offline.', err);
        return of({ exito: false, mensaje: 'Error de conexión con el servidor (API offline)' });
      })
    );
  }

  public register(datos: {
    nombre: string;
    apellido: string;
    documento: string;
    fecha_nacimiento: string;
    correo: string;
    telefono: string;
    ciudad: string;
    contrasena: string;
    rol?: 'admin' | 'usuario';
    pin_admin?: string;
  }): Observable<any> {
    return this.http.post<any>(this.apiUrl, { ...datos, action: 'register' }, { withCredentials: true }).pipe(
      tap((res: any) => this.guardarSesion(res)),
      catchError(err => {
        console.warn('API Auth offline.', err);
        return of({ exito: false, mensaje: 'Error de conexión con el servidor (API offline)' });
      })
    );
  }

  private guardarSesion(res: any) {
    if (res && res.exito && res.usuario) {
      this.versionEstadoSesion++;
      if (res.csrf_token) sessionStorage.setItem('petmatch_csrf_token', res.csrf_token);
      localStorage.setItem('petmatch_user', JSON.stringify(res.usuario));
      this.usuarioSubject.next(res.usuario);
      this.sesionVerificadaSubject.next(true);
    }
  }

  public solicitarRecuperacion(correo: string): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'recover', correo }, { withCredentials: true }).pipe(
      catchError(() => of({ exito: true, mensaje: 'Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.' }))
    );
  }

  public resetPassword(token: string, contrasena: string): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'reset_password', token, contrasena }, { withCredentials: true }).pipe(
      timeout(15000),
      catchError(err => {
        console.error(err);
        const respuesta = typeof err?.error?.mensaje === 'string'
          ? err.error.mensaje
          : typeof err?.error?.error === 'string'
            ? err.error.error
            : null;
        const mensaje = err instanceof TimeoutError
          ? 'El servidor tardó demasiado en responder. Inténtalo de nuevo.'
          : respuesta || 'Error de conexión con el servidor al restablecer.';
        return of({ exito: false, mensaje });
      })
    );
  }

  public obtenerUsuarios(): Observable<Usuario[]> {
    return this.http.post<Usuario[]>(this.apiUrl, { action: 'list_users' }, { withCredentials: true }).pipe(
      catchError(err => throwError(() => err))
    );
  }

  public promoverAAdmin(userId: number): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'promote_admin', user_id: userId }, { withCredentials: true }).pipe(
      catchError(() => of({ exito: false, mensaje: 'No se pudo completar la promoción.' }))
    );
  }

  public eliminarUsuario(userId: number): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'delete_user', user_id: userId }, { withCredentials: true }).pipe(
      catchError(err => of({
        exito: false,
        mensaje: err.error?.mensaje || (err.status === 0
          ? 'No se pudo conectar con el servidor. Verifica la conexión e inténtalo de nuevo.'
          : 'No se pudo eliminar el usuario.')
      }))
    );
  }

  public modificarUsuario(usuario: Usuario): Observable<any> {
    const { id, nombre, apellido, correo, telefono, ciudad } = usuario;
    return this.http.post<any>(this.apiUrl, { action: 'update_user', user_id: id, nombre, apellido, correo, telefono, ciudad }, { withCredentials: true }).pipe(
      catchError(err => of({
        exito: false,
        mensaje: err.error?.mensaje || (err.status === 0
          ? 'No se pudo conectar con el servidor. Verifica la conexión e inténtalo de nuevo.'
          : 'No se pudo modificar el usuario.')
      }))
    );
  }

  public logout() {
    this.versionEstadoSesion++;
    this.http.post<any>(this.apiUrl, { action: 'logout' }, { withCredentials: true }).subscribe({ error: () => undefined });
    localStorage.removeItem('petmatch_user');
    sessionStorage.removeItem('petmatch_csrf_token');
    this.usuarioSubject.next(null);
    this.sesionVerificadaSubject.next(true);
  }
}
