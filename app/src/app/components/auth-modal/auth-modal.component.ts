import { ChangeDetectorRef, Component, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalController, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeCircleOutline, personOutline, shieldCheckmarkOutline, lockClosedOutline, keyOutline, eyeOutline, eyeOffOutline } from 'ionicons/icons';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-auth-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: #FFFFFF;">
        <ion-title style="font-weight: 800; color: #101828;">{{ esLogin ? 'Iniciar Sesión' : 'Crear Cuenta' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="cerrar()">
            <ion-icon name="close-circle-outline" style="font-size: 1.6rem; color: #667085;"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="auth-content">
      <div class="auth-box">
        
        <!-- Selector de Rol para Ingreso / Registro -->
        <div class="role-selector">
          <button [class.active]="rolSeleccionado === 'usuario'" (click)="rolSeleccionado = 'usuario'">
            <ion-icon name="person-outline"></ion-icon> Usuario
          </button>
          <button [class.active]="rolSeleccionado === 'admin'" (click)="rolSeleccionado = 'admin'">
            <ion-icon name="shield-checkmark-outline"></ion-icon> Administrador
          </button>
        </div>

        <!-- FORMULARIO DE REGISTRO COMPLETO -->
        <ng-container *ngIf="!esLogin">
          <div class="form-row">
            <div class="form-group">
              <label>Nombre *</label>
              <input type="text" [(ngModel)]="nombre" placeholder="Ej: María" class="pm-input" />
            </div>
            <div class="form-group">
              <label>Apellido *</label>
              <input type="text" [(ngModel)]="apellido" placeholder="Ej: Rodríguez" class="pm-input" />
            </div>
          </div>

          <div class="form-group">
            <label>Documento de Identidad *</label>
            <input type="text" [(ngModel)]="documento" (ngModelChange)="actualizarDocumento($event)" placeholder="8 o 10 dígitos" class="pm-input" [class.input-error]="documento && !documentoValido" inputmode="numeric" pattern="[0-9]*" />
            <small *ngIf="documento && !documentoValido" class="field-error">{{ mensajeErrorDocumento }}</small>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label>Teléfono / WhatsApp *</label>
              <input type="tel" [(ngModel)]="telefono" (ngModelChange)="limpiarError()" placeholder="+57 3001234567" class="pm-input" [class.input-error]="telefono && !telefonoValido" autocomplete="tel" />
              <small *ngIf="telefono && !telefonoValido" class="field-error">Ingresa un celular colombiano de 10 dígitos, opcionalmente con +57.</small>
            </div>
            <div class="form-group">
              <label>Ciudad / Municipio *</label>
              <div style="position: relative;">
                <input type="text" [(ngModel)]="ciudad" (ngModelChange)="buscarCiudades($event)" placeholder="Ej: Bogotá, Cali..." class="pm-input" autocomplete="address-level2" />
                <div *ngIf="ciudadesSugeridas.length" style="position: absolute; z-index: 20; top: 100%; left: 0; right: 0; max-height: 220px; overflow-y: auto; background: #fff; border: 1px solid #D0D5DD; border-radius: 10px; box-shadow: 0 10px 24px rgba(16,24,40,.12);">
                  <button *ngFor="let sugerencia of ciudadesSugeridas" type="button" (click)="seleccionarCiudad(sugerencia)" style="display: block; width: 100%; text-align: left; border: 0; border-bottom: 1px solid #EEF2F6; background: #fff; padding: 10px 12px; color: #344054; cursor: pointer;">
                    {{ sugerencia }}
                  </button>
                </div>
              </div>
              <small *ngIf="errorSugerenciasCiudad" class="field-error">{{ errorSugerenciasCiudad }}</small>
            </div>
          </div>

          <div class="form-group">
            <label for="auth-birth-date">Fecha de nacimiento *</label>
            <input id="auth-birth-date" type="date" [(ngModel)]="fechaNacimiento" (ngModelChange)="limpiarError()" [max]="fechaNacimientoMaxima" class="pm-input" [class.input-error]="fechaNacimiento && !fechaNacimientoValida" autocomplete="bday" />
            <small *ngIf="!fechaNacimiento" class="field-error">Ingresa tu fecha de nacimiento para comprobar que tienes 18 años o más.</small>
            <small *ngIf="fechaNacimiento && !fechaNacimientoValida" class="field-error">{{ mensajeFechaNacimiento }}</small>
          </div>
        </ng-container>

        <div class="form-group">
          <label for="auth-email">Correo Electrónico *</label>
          <input id="auth-email" type="email" [(ngModel)]="correo" (ngModelChange)="limpiarError()" placeholder="usuario@gmail.com" class="pm-input" [class.input-error]="correo && !correoValido" autocomplete="email" />
          <small *ngIf="correo && !correoValido" class="field-error">Escribe un correo válido, por ejemplo usuario@gmail.com.</small>
        </div>

        <div class="form-group">
          <label for="auth-password">Contraseña *</label>
          <div class="password-wrapper">
            <input id="auth-password" [type]="mostrarContrasena ? 'text' : 'password'" [(ngModel)]="contrasena" (ngModelChange)="limpiarError()" placeholder="Mínimo 8 caracteres" class="pm-input" [class.input-error]="contrasena && !contrasenaValida" autocomplete="current-password" />
            <button type="button" class="password-toggle" (click)="mostrarContrasena = !mostrarContrasena" [attr.aria-label]="mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'">
              <ion-icon [name]="mostrarContrasena ? 'eye-off-outline' : 'eye-outline'"></ion-icon>
            </button>
          </div>
          <small *ngIf="contrasena && !contrasenaValida" class="field-error">Falta: {{ requisitosFaltantes.join(', ') }}.</small>
        </div>

        <!-- Campo PIN obligatorio si seleccionó Administrador -->
        <div *ngIf="rolSeleccionado === 'admin'" class="form-group">
          <label class="pin-label">
            <ion-icon name="lock-closed-outline"></ion-icon> PIN de Seguridad Administrador *
          </label>
          <input type="password" [(ngModel)]="pinAdmin" placeholder="pin de 4 numeros" class="pm-input pin-input" />
        </div>

        <div *ngIf="errorMensaje" class="auth-error" role="alert">{{ errorMensaje }}</div>

        <button class="pm-btn-primary full-width" (click)="submit()" [disabled]="!formularioValido">
          {{ esLogin ? (rolSeleccionado === 'admin' ? 'Ingresar como Administrador' : 'Ingresar como Usuario') : 'Crear Cuenta en PetMatch' }}
        </button>

        <button *ngIf="esLogin" type="button" class="forgot-password" (click)="mostrarRecuperacion = !mostrarRecuperacion">
          ¿Olvidaste tu contraseña?
        </button>

        <div *ngIf="esLogin && mostrarRecuperacion" class="recovery-box">
          <label for="recovery-email">Recuperar acceso</label>
          <input id="recovery-email" type="email" [(ngModel)]="correoRecuperacion" placeholder="Tu correo electrónico" class="pm-input" autocomplete="email" />
          <button type="button" class="recovery-button" (click)="solicitarRecuperacion()" [disabled]="!emailValido(correoRecuperacion)">Enviar instrucciones</button>
          <small *ngIf="mensajeRecuperacion" class="recovery-message">{{ mensajeRecuperacion }}</small>
        </div>

        <div class="toggle-mode" (click)="esLogin = !esLogin">
          <span>{{ esLogin ? '¿No tienes cuenta? Regístrate aquí' : '¿Ya tienes cuenta? Inicia sesión' }}</span>
        </div>

      </div>
    </ion-content>
  `,
  styles: [`
    .auth-content {
      --background: #F4F9FD;
    }
    .auth-box {
      padding: 24px;
    }
    .role-selector {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      background: #E0F7FA;
      padding: 6px;
      border-radius: 16px;
      margin-bottom: 16px;
    }
    .role-selector button {
      border: none;
      background: transparent;
      padding: 10px;
      border-radius: 12px;
      font-weight: 700;
      color: #00C2E8;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
      font-size: 0.88rem;
    }
    .role-selector button.active {
      background: #FFFFFF;
      color: #101828;
      box-shadow: 0 4px 12px rgba(0, 194, 232, 0.15);
    }
    .pin-alert {
      display: flex;
      gap: 10px;
      align-items: center;
      background: #F4F3FF;
      color: #5925DC;
      padding: 12px;
      border-radius: 14px;
      margin-bottom: 16px;
      font-size: 0.8rem;
      border: 1px solid rgba(127, 86, 217, 0.2);
      ion-icon {
        font-size: 1.4rem;
        color: #7F56D9;
      }
      p {
        margin: 2px 0 0 0;
        opacity: 0.85;
      }
    }
    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .form-group {
      margin-bottom: 14px;
    }
    .form-group label {
      display: block;
      font-size: 0.82rem;
      font-weight: 700;
      color: #344054;
      margin-bottom: 4px;
    }
    .pin-label {
      color: #7F56D9 !important;
      display: flex !important;
      align-items: center;
      gap: 4px;
    }
    .pm-input {
      width: 100%;
      padding: 10px 14px;
      border-radius: 12px;
      border: 1px solid #D0D5DD;
      background: #FFFFFF;
      font-size: 0.92rem;
      outline: none;
    }
    .pin-input {
      border-color: #7F56D9;
      box-shadow: 0 0 0 3px rgba(127, 86, 217, 0.1);
    }
    .full-width {
      width: 100%;
      margin-top: 14px;
    }
    .full-width:disabled, .recovery-button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .password-wrapper {
      position: relative;
    }
    .password-wrapper .pm-input {
      padding-right: 48px;
    }
    .password-toggle {
      position: absolute;
      top: 50%;
      right: 8px;
      transform: translateY(-50%);
      border: 0;
      background: transparent;
      color: #667085;
      font-size: 1.2rem;
      cursor: pointer;
    }
    .input-error {
      border-color: #F04438;
    }
    .field-error {
      display: block;
      margin-top: 5px;
      color: #D92D20;
      font-size: 0.75rem;
    }
    .auth-error {
      padding: 10px 12px;
      border: 1px solid #FDA29B;
      border-radius: 10px;
      background: #FEF3F2;
      color: #B42318;
      font-size: 0.82rem;
    }
    .forgot-password, .recovery-button {
      border: 0;
      background: transparent;
      color: #007C91;
      font-weight: 700;
      cursor: pointer;
    }
    .forgot-password {
      display: block;
      margin: 14px auto 0;
      font-size: 0.84rem;
    }
    .recovery-box {
      display: grid;
      gap: 8px;
      margin-top: 14px;
      padding: 14px;
      border-radius: 12px;
      background: #F0FBFD;
    }
    .recovery-box label {
      color: #344054;
      font-size: 0.8rem;
      font-weight: 700;
    }
    .recovery-button {
      padding: 8px;
    }
    .recovery-message {
      color: #027A48;
      font-size: 0.75rem;
    }
    .toggle-mode {
      text-align: center;
      margin-top: 20px;
      color: #00C2E8;
      font-size: 0.88rem;
      font-weight: 700;
      cursor: pointer;
    }
  `]
})
export class AuthModalComponent implements OnDestroy {
  esLogin = true;
  rolSeleccionado: 'usuario' | 'admin' = 'usuario';

  nombre = '';
  apellido = '';
  documento = '';
  correo = '';
  telefono = '';
  ciudad = '';
  fechaNacimiento = '';
  ciudadesSugeridas: string[] = [];
  errorSugerenciasCiudad = '';
  private temporizadorCiudades: ReturnType<typeof setTimeout> | undefined;
  contrasena = '';
  pinAdmin = '';
  mostrarContrasena = false;
  errorMensaje = '';
  mostrarRecuperacion = false;
  correoRecuperacion = '';
  mensajeRecuperacion = '';

  constructor(
    private modalCtrl: ModalController,
    private authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ closeCircleOutline, personOutline, shieldCheckmarkOutline, lockClosedOutline, keyOutline, eyeOutline, eyeOffOutline });
  }

  emailValido(correo: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim());
  }

  get correoValido(): boolean {
    return this.emailValido(this.correo);
  }

  get requisitosFaltantes(): string[] {
    const faltantes: string[] = [];
    if (this.contrasena.length < 8) faltantes.push('mínimo 8 caracteres');
    if (!/[A-Z]/.test(this.contrasena)) faltantes.push('una mayúscula');
    if (!/[a-z]/.test(this.contrasena)) faltantes.push('una minúscula');
    if (!/[0-9]/.test(this.contrasena)) faltantes.push('un número');
    if (!/[!@#$%^&*(),.?":{}|<>_\-\[\]\\/]/.test(this.contrasena)) faltantes.push('un carácter especial');
    return faltantes;
  }

  get contrasenaValida(): boolean {
    return this.requisitosFaltantes.length === 0;
  }

  get documentoValido(): boolean {
    return /^[1-9]\d{7}(\d{2})?$/.test(this.documento);
  }

  get telefonoValido(): boolean {
    const telefonoNormalizado = this.telefono.trim().replace(/[\s().-]/g, '');
    return /^(?:\+?57)?3\d{9}$/.test(telefonoNormalizado);
  }

  get fechaNacimientoMaxima(): string {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  }

  private calcularEdad(): number | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(this.fechaNacimiento)) return null;
    const [anio, mes, dia] = this.fechaNacimiento.split('-').map(Number);
    const nacimiento = new Date(anio, mes - 1, dia);
    if (nacimiento.getFullYear() !== anio || nacimiento.getMonth() !== mes - 1 || nacimiento.getDate() !== dia) return null;
    if (this.fechaNacimiento > this.fechaNacimientoMaxima) return null;

    const hoy = new Date();
    let edad = hoy.getFullYear() - anio;
    if (hoy.getMonth() < mes - 1 || (hoy.getMonth() === mes - 1 && hoy.getDate() < dia)) edad--;
    return edad;
  }

  get fechaNacimientoValida(): boolean {
    const edad = this.calcularEdad();
    return edad !== null && edad >= 18;
  }

  get mensajeFechaNacimiento(): string {
    if (!this.fechaNacimiento) return 'La fecha de nacimiento es obligatoria.';
    if (this.fechaNacimiento > this.fechaNacimientoMaxima) return 'La fecha de nacimiento no puede ser futura.';
    const edad = this.calcularEdad();
    if (edad === null) return 'Ingresa una fecha de nacimiento válida.';
    if (edad < 18) return 'Lo sentimos, PetMatch es una plataforma exclusiva para mayores de 18 años';
    return '';
  }

  actualizarDocumento(valor: string) {
    this.documento = valor;
    this.limpiarError();
  }

  ngOnDestroy() {
    if (this.temporizadorCiudades) clearTimeout(this.temporizadorCiudades);
  }

  buscarCiudades(texto: string) {
    this.ciudad = texto;
    this.ciudadesSugeridas = [];
    this.errorSugerenciasCiudad = '';
    if (this.temporizadorCiudades) clearTimeout(this.temporizadorCiudades);

    const consulta = texto.trim();
    if (consulta.length < 3) return;

    this.temporizadorCiudades = setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&accept-language=es&countrycodes=co&limit=8&q=${encodeURIComponent(consulta)}`;
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const resultados = await response.json();
        const ciudades = Array.isArray(resultados)
          ? resultados.map((resultado: { address?: Record<string, string> }) => {
              const address = resultado.address || {};
              const municipio = address['city'] || address['town'] || address['village'] || address['municipality'] || address['county'];
              const departamento = address['state'];
              return municipio
                ? [municipio, departamento].filter(Boolean).join(', ')
                : '';
            }).filter((ciudad: string, index: number, lista: string[]) => ciudad && lista.indexOf(ciudad) === index)
          : [];
        if (this.ciudad.trim() !== consulta) return;
        this.ciudadesSugeridas = ciudades;
        this.errorSugerenciasCiudad = ciudades.length ? '' : 'No encontramos coincidencias. Puedes escribir la ciudad manualmente.';
      } catch {
        if (this.ciudad.trim() !== consulta) return;
        this.ciudadesSugeridas = [];
        this.errorSugerenciasCiudad = 'No se pudieron cargar sugerencias. Puedes escribir la ciudad manualmente.';
      }
      this.cdr.detectChanges();
    }, 350);
  }

  seleccionarCiudad(ciudad: string) {
    this.ciudad = ciudad;
    this.ciudadesSugeridas = [];
    this.errorSugerenciasCiudad = '';
  }

  get mensajeErrorDocumento(): string {
    if (this.documento.length === 0) return 'El documento es obligatorio.';
    if (/[^0-9]/.test(this.documento)) return 'El documento debe contener solo números, sin letras ni caracteres especiales.';
    if (this.documento.startsWith('0')) return 'El documento no puede comenzar con cero.';
    if (!this.documentoValido) return 'El documento debe tener exactamente 8 o 10 dígitos.';
    return '';
  }

  get formularioValido(): boolean {
    const contrasenaAceptable = this.esLogin ? this.contrasena.length > 0 : this.contrasenaValida;
    const registroCompleto = this.esLogin ? true : this.documentoValido && this.telefonoValido && this.fechaNacimientoValida;
    return this.correoValido && contrasenaAceptable && registroCompleto && (this.rolSeleccionado !== 'admin' || this.pinAdmin.trim() !== '');
  }

  limpiarError() {
    this.errorMensaje = '';
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  submit() {
    if (!this.esLogin && !this.documentoValido) {
      this.errorMensaje = this.mensajeErrorDocumento || 'El documento de identidad debe tener 8 o 10 dígitos numéricos.';
      return;
    }
    if (!this.esLogin && !this.telefonoValido) {
      this.errorMensaje = 'Ingresa un celular colombiano válido de 10 dígitos, opcionalmente con +57.';
      return;
    }
    if (!this.esLogin && !this.fechaNacimientoValida) {
      this.errorMensaje = this.mensajeFechaNacimiento || 'La fecha de nacimiento es obligatoria.';
      return;
    }
    if (!this.formularioValido) {
      this.errorMensaje = !this.correoValido ? 'El correo electrónico no tiene un formato válido.' : (this.esLogin ? 'Ingresa tu contraseña.' : `La contraseña no cumple: ${this.requisitosFaltantes.join(', ')}.`);
      return;
    }

    if (this.esLogin) {
      this.authService.login(this.correo, this.contrasena, this.rolSeleccionado, this.pinAdmin).subscribe(res => {
        if (res.exito) {
          this.errorMensaje = '';
          this.modalCtrl.dismiss();
        } else if (res.requiere_pin) {
          // Cuenta de administrador: se redirige al inicio de sesión de Administrador para pedir el PIN
          this.rolSeleccionado = 'admin';
          this.pinAdmin = '';
          this.errorMensaje = res.mensaje || 'Esta cuenta es de administrador. Ingresa tu PIN de seguridad.';
        } else {
          this.errorMensaje = res.mensaje || 'Las credenciales son incorrectas.';
        }
      });
    } else {
      if (!this.nombre.trim() || !this.apellido.trim() || !this.telefono.trim() || !this.ciudad.trim()) {
        this.errorMensaje = 'Completa todos los campos del registro: nombre, apellido, teléfono y ciudad.';
        return;
      }

      this.authService.register({
        nombre: this.nombre,
        apellido: this.apellido,
        documento: this.documento,
        fecha_nacimiento: this.fechaNacimiento,
        correo: this.correo,
        telefono: this.telefono,
        ciudad: this.ciudad,
        contrasena: this.contrasena,
        rol: this.rolSeleccionado,
        pin_admin: this.pinAdmin
      }).subscribe(res => {
        if (res.exito) {
          this.errorMensaje = '';
          this.modalCtrl.dismiss();
        } else {
          this.errorMensaje = res.mensaje || 'No se pudo crear la cuenta.';
        }
      });
    }
  }

  solicitarRecuperacion() {
    this.authService.solicitarRecuperacion(this.correoRecuperacion).subscribe(res => {
      this.mensajeRecuperacion = res.mensaje || 'Si el correo está registrado, recibirás instrucciones para recuperar tu cuenta.';
    });
  }
}
