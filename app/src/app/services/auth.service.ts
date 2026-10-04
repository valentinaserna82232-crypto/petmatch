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
    return `http://${host}`;
  }
  private apiUrl = this.getBaseUrl() + '/petmatch/api/auth.php';
  private readonly ADMIN_TOKEN_KEY = 'petmatch_admin_token';

  private usuarioSubject = new BehaviorSubject<Usuario | null>(this.getStoredUser());
  public usuario$: Observable<Usuario | null> = this.usuarioSubject.asObservable();

  constructor(private http: HttpClient, private modalCtrl: ModalController) {
    this.verificarSesionAdmin();
  }

  private getStoredUser(): Usuario | null {
    const saved = localStorage.getItem('petmatch_user');
    if (saved) {
      try {
        const user: Usuario = JSON.parse(saved);
        // Una sesión de administrador sin token emitido por el backend (PIN validado) no es válida
        if (user?.rol === 'admin' && !localStorage.getItem(this.ADMIN_TOKEN_KEY)) {
          localStorage.removeItem('petmatch_user');
          return null;
        }
        return user;
      } catch (e) {
        console.error(e);
      }
    }
    return null;
  }

  // Comprueba en el backend que la sesión de administrador guardada fue obtenida con PIN válido
  private verificarSesionAdmin() {
    const user = this.usuarioSubject.value;
    if (!user || user.rol !== 'admin') return;
    const token = localStorage.getItem(this.ADMIN_TOKEN_KEY) || '';
    this.http.post<any>(this.apiUrl, { action: 'verify_admin', user_id: user.id, admin_token: token }).pipe(
      catchError(() => of({ valido: false }))
    ).subscribe(res => {
      if (!res || res.valido !== true) {
        this.logout();
        this.abrirLoginAdmin('Tu sesión de administrador no es válida. Ingresa nuevamente con tu PIN.');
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
    return this.usuarioSubject.value?.rol === 'admin' && !!localStorage.getItem(this.ADMIN_TOKEN_KEY);
  }

  public get estaAutenticado(): boolean {
    return this.usuarioSubject.value !== null;
  }

  public setRole(rol: 'admin' | 'usuario') {
    const currentUser = this.usuarioSubject.value || {
      id: 0,
      nombre: 'Usuario',
      correo: 'usuario@petmatch.com',
      rol: rol
    };
    
    const updatedUser: Usuario = {
      ...currentUser,
      rol: rol
    };

    localStorage.setItem('petmatch_user', JSON.stringify(updatedUser));
    this.usuarioSubject.next(updatedUser);
  }

  public login(correo: string, contrasena: string, rolSolicitado: 'usuario' | 'admin' = 'usuario', pinAdmin: string = ''): Observable<any> {
    // El PIN y el rol se validan exclusivamente en el backend
    return this.http.post<any>(this.apiUrl, { action: 'login', correo, contrasena, rol: rolSolicitado, pin_admin: pinAdmin }).pipe(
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
    correo: string;
    telefono: string;
    ciudad: string;
    contrasena: string;
    rol?: 'admin' | 'usuario';
    pin_admin?: string;
  }): Observable<any> {
    return this.http.post<any>(this.apiUrl, { ...datos, action: 'register' }).pipe(
      tap((res: any) => this.guardarSesion(res)),
      catchError(err => {
        console.warn('API Auth offline.', err);
        return of({ exito: false, mensaje: 'Error de conexión con el servidor (API offline)' });
      })
    );
  }

  private guardarSesion(res: any) {
    if (res && res.exito && res.usuario) {
      if (res.usuario.rol === 'admin') {
        if (!res.admin_token) return; // Nunca crear sesión admin sin validación de PIN en backend
        localStorage.setItem(this.ADMIN_TOKEN_KEY, res.admin_token);
      } else {
        localStorage.removeItem(this.ADMIN_TOKEN_KEY);
      }
      localStorage.setItem('petmatch_user', JSON.stringify(res.usuario));
      this.usuarioSubject.next(res.usuario);
    }
  }

  public solicitarRecuperacion(correo: string): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'recover', correo }).pipe(
      catchError(() => of({ exito: true, mensaje: 'Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.' }))
    );
  }

  public resetPassword(token: string, contrasena: string): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'reset_password', token, contrasena }).pipe(
      catchError(err => {
        console.error(err);
        return of({ exito: false, mensaje: 'Error de conexión con el servidor al restablecer.' });
      })
    );
  }

  public obtenerUsuarios(): Observable<Usuario[]> {
    return this.http.post<Usuario[]>(this.apiUrl, { action: 'list_users' }).pipe(
      catchError((err) => {
        const ts = new Date().getTime();
        const baseUrl = this.getBaseUrl();
        return this.http.get<Usuario[]>(`${baseUrl}/petmatch/api/usuarios.php?t=${ts}`).pipe(
          catchError((err2) => {
            console.error('Error cargando usuarios desde backend:', err2);
            return of([]);
          })
        );
      })
    );
  }

  public promoverAAdmin(userId: number): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'promote_admin', user_id: userId, rol: 'admin' }).pipe(
      catchError(() => {
        const savedList = localStorage.getItem('petmatch_lista_usuarios');
        if (savedList) {
          const list: Usuario[] = JSON.parse(savedList);
          const updated = list.map(u => u.id === userId ? { ...u, rol: 'admin' as const } : u);
          localStorage.setItem('petmatch_lista_usuarios', JSON.stringify(updated));
        }
        return of({ exito: true, mensaje: 'Usuario ascendido a Administrador con éxito' });
      })
    );
  }

  public eliminarUsuario(userId: number): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'delete_user', user_id: userId }).pipe(
      catchError(() => {
        return of({ exito: false, mensaje: 'Error al eliminar el usuario' });
      })
    );
  }

  public modificarUsuario(usuario: Usuario): Observable<any> {
    return this.http.post<any>(this.apiUrl, { action: 'update_user', user_id: usuario.id, ...usuario }).pipe(
      catchError(() => {
        return of({ exito: false, mensaje: 'Error al modificar el usuario' });
      })
    );
  }

  public logout() {
    localStorage.removeItem('petmatch_user');
    localStorage.removeItem(this.ADMIN_TOKEN_KEY);
    this.usuarioSubject.next(null);
  }
}
