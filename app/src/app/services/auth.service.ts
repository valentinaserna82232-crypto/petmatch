import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ModalController } from '@ionic/angular';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';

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
  private getBaseUrl(): string {
    const host = window.location.hostname || 'localhost';
    return `${window.location.protocol}//${host}`;
  }
  private apiUrl = this.getBaseUrl() + '/petmatch/api/auth.php';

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
    this.http.post<any>(this.apiUrl, { action: 'verify_session' }, { withCredentials: true }).pipe(
      catchError(() => of({ valido: false, usuario: null }))
    ).subscribe(res => {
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
      if (res.csrf_token) sessionStorage.setItem('petmatch_csrf_token', res.csrf_token);
      localStorage.setItem('petmatch_user', JSON.stringify(res.usuario));
      this.usuarioSubject.next(res.usuario);
    }
  }

  public solicitarRecuperacion(correo: string): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'recover', correo }, { withCredentials: true }).pipe(
      catchError(() => of({ exito: true, mensaje: 'Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.' }))
    );
  }

  public resetPassword(token: string, contrasena: string): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'reset_password', token, contrasena }, { withCredentials: true }).pipe(
      catchError(err => {
        console.error(err);
        return of({ exito: false, mensaje: 'Error de conexión con el servidor al restablecer.' });
      })
    );
  }

  public obtenerUsuarios(): Observable<Usuario[]> {
    return this.http.post<Usuario[]>(this.apiUrl, { action: 'list_users' }, { withCredentials: true }).pipe(
      catchError(() => of([]))
    );
  }

  public promoverAAdmin(userId: number): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'promote_admin', user_id: userId }, { withCredentials: true }).pipe(
      catchError(() => of({ exito: false, mensaje: 'No se pudo completar la promoción.' }))
    );
  }

  public eliminarUsuario(userId: number): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'delete_user', user_id: userId }, { withCredentials: true }).pipe(
      catchError(() => {
        return of({ exito: false, mensaje: 'Error al eliminar el usuario' });
      })
    );
  }

  public modificarUsuario(usuario: Usuario): Observable<any> {
    const { id, nombre, apellido, correo, telefono, ciudad } = usuario;
    return this.http.post<any>(this.apiUrl, { action: 'update_user', user_id: id, nombre, apellido, correo, telefono, ciudad }, { withCredentials: true }).pipe(
      catchError(() => {
        return of({ exito: false, mensaje: 'Error al modificar el usuario' });
      })
    );
  }

  public logout() {
    this.http.post<any>(this.apiUrl, { action: 'logout' }, { withCredentials: true }).subscribe({ error: () => undefined });
    localStorage.removeItem('petmatch_user');
    sessionStorage.removeItem('petmatch_csrf_token');
    this.usuarioSubject.next(null);
  }
}
