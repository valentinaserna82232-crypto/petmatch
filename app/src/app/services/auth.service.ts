import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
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
  public readonly PIN_ADMIN_DEFAULT = '1234';

  private usuarioSubject = new BehaviorSubject<Usuario | null>(this.getStoredUser());
  public usuario$: Observable<Usuario | null> = this.usuarioSubject.asObservable();

  constructor(private http: HttpClient) {}

  private getStoredUser(): Usuario | null {
    const saved = localStorage.getItem('petmatch_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return null;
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
    if (rolSolicitado === 'admin' && pinAdmin.trim() !== this.PIN_ADMIN_DEFAULT) {
      return of({ exito: false, mensaje: 'PIN de seguridad de Administrador incorrecto (PIN demo: 1234)' });
    }

    return this.http.post<any>(this.apiUrl, { action: 'login', correo, contrasena, rol: rolSolicitado, pin_admin: pinAdmin }).pipe(
      tap((res: any) => {
        if (res && res.exito && res.usuario) {
          localStorage.setItem('petmatch_user', JSON.stringify(res.usuario));
          this.usuarioSubject.next(res.usuario);
        }
      }),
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
    const rolFinal = datos.rol || 'usuario';

    if (rolFinal === 'admin' && datos.pin_admin?.trim() !== this.PIN_ADMIN_DEFAULT) {
      // Allow registration without PIN, backend will set solicita_admin = 1
    }

    return this.http.post<any>(this.apiUrl, { ...datos, action: 'register' }).pipe(
      tap((res: any) => {
        if (res && res.exito && res.usuario) {
          localStorage.setItem('petmatch_user', JSON.stringify(res.usuario));
          this.usuarioSubject.next(res.usuario);
        }
      }),
      catchError(err => {
        console.warn('API Auth offline.', err);
        return of({ exito: false, mensaje: 'Error de conexión con el servidor (API offline)' });
      })
    );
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
    const ts = new Date().getTime();
    return this.http.get<Usuario[]>(`${this.apiUrl}?action=list_users&t=${ts}`).pipe(
      catchError((err) => {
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
    this.usuarioSubject.next(null);
  }
}
