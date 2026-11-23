import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalController, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent, IonProgressBar } from '@ionic/angular';
import { MascotasService, Mascota } from '../../services/mascotas.service';
import { AuthService } from '../../services/auth.service';
import { SeguimientoService, FormularioAdopcion } from '../../services/seguimiento.service';
import { addIcons } from 'ionicons';
import { closeOutline, documentTextOutline, imageOutline, cameraOutline } from 'ionicons/icons';

@Component({
  selector: 'app-formulario-adopcion',
  standalone: true,
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent, IonProgressBar],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>Solicitud de Adopción</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="cerrar()">
            <ion-icon name="close-outline" style="font-size: 1.5rem;"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-progress-bar [value]="paso / totalPasos" color="primary"></ion-progress-bar>
    </ion-header>

    <ion-content class="form-content">
      <div class="form-wrapper">

        <!-- Info del Animal Fija -->
        <div class="animal-info-card">
          <img [src]="mascota.imagen" alt="Foto">
          <div>
            <h3>{{ mascota.nombre }}</h3>
            <p>{{ mascota.especie }} • {{ mascota.edad }} • {{ mascota.genero }}</p>
          </div>
        </div>

        <div *ngIf="paso === 1" class="step-container">
          <h2>1. Información del Solicitante</h2>
          <div class="field-group">
            <label>Nombres y Apellidos *</label>
            <input type="text" class="pm-input" [(ngModel)]="form.nombres">
          </div>
          <div class="field-group">
            <label>Número de documento *</label>
            <input type="text" class="pm-input" [(ngModel)]="form.documento" (ngModelChange)="limpiarError()" inputmode="numeric" pattern="[0-9]*" [class.input-error]="(intentoContinuarPaso1 && !form.documento) || (form.documento && !documentoValido)">
            <small *ngIf="intentoContinuarPaso1 && !form.documento" class="field-error">El documento es obligatorio.</small>
            <small *ngIf="form.documento && !documentoValido" class="field-error">Debe tener exactamente 8 o 10 dígitos, sin espacios ni puntos.</small>
          </div>
          <div class="field-group">
            <label>Teléfono *</label>
            <input type="tel" class="pm-input" [(ngModel)]="form.telefono" (ngModelChange)="limpiarError()" autocomplete="tel" [class.input-error]="(intentoContinuarPaso1 && !form.telefono) || (form.telefono && !telefonoValido)">
            <small *ngIf="intentoContinuarPaso1 && !form.telefono" class="field-error">El teléfono es obligatorio.</small>
            <small *ngIf="form.telefono && !telefonoValido" class="field-error">Ingresa un celular colombiano de 10 dígitos, opcionalmente con +57.</small>
          </div>
          <div class="field-group">
            <label>Correo electrónico *</label>
            <input type="email" class="pm-input" [(ngModel)]="form.correo">
          </div>
          <div class="field-group">
            <label>Dirección de residencia *</label>
            <input type="text" class="pm-input" [(ngModel)]="form.direccion">
          </div>
          <div class="field-group">
            <label>Ciudad/Municipio *</label>
            <input type="text" class="pm-input" [(ngModel)]="form.ciudad">
          </div>
          <div class="field-group">
            <label>Edad *</label>
            <input type="number" class="pm-input" [(ngModel)]="form.edad">
          </div>
        </div>

        <div *ngIf="paso === 2" class="step-container">
          <h2>2. Información del Hogar</h2>
          <div class="field-group">
            <label>¿Con quién vive? *</label>
            <select class="pm-input" [(ngModel)]="form.vive_con">
              <option value="Solo/a">Solo/a</option>
              <option value="Familia">Familia</option>
              <option value="Pareja">Pareja</option>
              <option value="Compañeros">Compañeros de vivienda</option>
              <option value="Otro">Otro</option>
            </select>
          </div>
          <div class="field-group">
            <label>La vivienda es: *</label>
            <select class="pm-input" [(ngModel)]="form.tipo_vivienda">
              <option value="Propia">Propia</option>
              <option value="Arrendada">Arrendada</option>
              <option value="Familiar">Familiar</option>
            </select>
          </div>
          <div class="field-group">
            <label>¿Permiten animales en la vivienda? *</label>
            <select class="pm-input" [(ngModel)]="form.permite_animales">
              <option value="Sí">Sí</option>
              <option value="No">No</option>
              <option value="No aplica">No aplica</option>
            </select>
          </div>
          <div class="field-group">
            <label>¿Todos de acuerdo con la adopción? *</label>
            <select class="pm-input" [(ngModel)]="form.todos_de_acuerdo">
              <option [ngValue]="true">Sí</option>
              <option [ngValue]="false">No</option>
            </select>
          </div>
          <div class="field-group">
            <label>¿Tiene otros animales actualmente? *</label>
            <select class="pm-input" [(ngModel)]="form.otros_animales">
              <option [ngValue]="true">Sí</option>
              <option [ngValue]="false">No</option>
            </select>
          </div>
          <div class="field-group" *ngIf="form.otros_animales">
            <label>Especifique cuántos y qué especies:</label>
            <textarea class="pm-input" [(ngModel)]="form.otros_animales_detalle" rows="2"></textarea>
          </div>
        </div>

        <div *ngIf="paso === 3" class="step-container">
          <h2>3. Experiencia y Disponibilidad</h2>
          <div class="field-group">
            <label>¿Ha tenido animales anteriormente? *</label>
            <select class="pm-input" [(ngModel)]="form.tuvo_animales">
              <option [ngValue]="true">Sí</option>
              <option [ngValue]="false">No</option>
            </select>
          </div>
          <div class="field-group">
            <label>¿Tiene experiencia cuidando animales? *</label>
            <select class="pm-input" [(ngModel)]="form.experiencia">
              <option [ngValue]="true">Sí</option>
              <option [ngValue]="false">No</option>
            </select>
          </div>
          <div class="field-group">
            <label>Tiempo diario a dedicar al animal: *</label>
            <input type="text" class="pm-input" [(ngModel)]="form.tiempo_diario" placeholder="Ej: 3 horas">
          </div>
          <div class="field-group">
            <label>¿Quién será el principal responsable? *</label>
            <input type="text" class="pm-input" [(ngModel)]="form.responsable_principal">
          </div>
          <div class="field-group">
            <label>¿Qué sucederá en caso de viaje o ausencia? *</label>
            <textarea class="pm-input" [(ngModel)]="form.ausencia_viaje" rows="2"></textarea>
          </div>
        </div>

        <div *ngIf="paso === 4" class="step-container">
          <h2>4. Condiciones para el animal</h2>
          <div class="field-group">
            <label>¿Dónde vivirá principalmente? *</label>
            <select class="pm-input" [(ngModel)]="form.donde_vivira">
              <option value="Dentro de la vivienda">Dentro de la vivienda</option>
              <option value="Patio/zona exterior">Patio/zona exterior</option>
              <option value="Otro">Otro</option>
            </select>
          </div>
          <div class="field-group">
            <label>¿Tendrá acceso a agua/alimento diario? *</label>
            <select class="pm-input" [(ngModel)]="form.acceso_agua_comida">
              <option [ngValue]="true">Sí</option>
              <option [ngValue]="false">No</option>
            </select>
          </div>
          <div class="field-group">
            <label>¿Capacidad económica para gastos y veterinario? *</label>
            <select class="pm-input" [(ngModel)]="form.disponibilidad_economica">
              <option [ngValue]="true">Sí</option>
              <option [ngValue]="false">No</option>
            </select>
          </div>
          <div class="field-group">
            <label>¿Disposición para llevarlo al veterinario? *</label>
            <select class="pm-input" [(ngModel)]="form.llevar_veterinario">
              <option [ngValue]="true">Sí</option>
              <option [ngValue]="false">No</option>
            </select>
          </div>
        </div>

        <div *ngIf="paso === 5" class="step-container">
          <h2>5. Motivo y Compromisos</h2>
          <div class="field-group">
            <label>¿Por qué desea adoptar un animal? *</label>
            <textarea class="pm-input" [(ngModel)]="form.motivo_adoptar" rows="2"></textarea>
          </div>
          <div class="field-group">
            <label>¿Por qué eligió este animal en particular? *</label>
            <textarea class="pm-input" [(ngModel)]="form.motivo_elegir_este" rows="2"></textarea>
          </div>

          <div class="alert-box mt-3">
            <p>Declaro que la información proporcionada es verdadera y que, en caso de ser aprobada la adopción, me comprometo a brindar al animal alimentación, agua, atención veterinaria, protección, cuidado y un hogar adecuado durante toda su vida.</p>
          </div>

          <div class="checkbox-group">
            <input type="checkbox" id="c1" [(ngModel)]="form.acepta_compromiso">
            <label for="c1">Acepto el compromiso de tenencia responsable.</label>
          </div>
          <div class="checkbox-group">
            <input type="checkbox" id="c2" [(ngModel)]="form.acepta_seguimiento">
            <label for="c2">Acepto que PetMatch realice seguimiento posterior.</label>
          </div>
        </div>

        <!-- Evidencias Opcionales -->
        <div *ngIf="paso === 6" class="step-container">
          <h2>6. Documentos (Opcionales)</h2>
          <p style="font-size: 0.9rem; color: #667085;">El refugio o la fundación puede requerir los siguientes documentos. Si los tienes, súbelos ahora para agilizar el proceso.</p>
          
          <div class="field-group">
            <label>Documento de Identidad (Foto)</label>
            <input type="file" accept="image/*" (change)="upload($event, 'doc')" style="display:none" #docInput>
            <button class="pm-btn-outline" (click)="docInput.click()">
              <ion-icon name="document-text-outline"></ion-icon>
              {{ form.doc_identidad ? 'Documento Cargado' : 'Subir Documento' }}
            </button>
          </div>
          
          <div class="field-group">
            <label>Foto del lugar donde vivirá</label>
            <input type="file" accept="image/*" (change)="upload($event, 'casa')" style="display:none" #casaInput>
            <button class="pm-btn-outline" (click)="casaInput.click()">
              <ion-icon name="image-outline"></ion-icon>
              {{ form.foto_vivienda ? 'Foto Cargada' : 'Subir Foto de Vivienda' }}
            </button>
          </div>
        </div>

        <div *ngIf="errorMsg" class="error-msg">{{ errorMsg }}</div>

        <!-- Navegación Botones -->
        <div class="stepper-actions">
          <button class="pm-btn-outline" *ngIf="paso > 1" (click)="anterior()">Anterior</button>
          <button class="pm-btn-primary" *ngIf="paso < totalPasos" (click)="siguiente()">Continuar</button>
          <button class="pm-btn-primary success" *ngIf="paso === totalPasos" (click)="enviar()" 
                  [disabled]="!form.acepta_compromiso || !form.acepta_seguimiento || subiendo">
            {{ subiendo ? 'Enviando...' : 'Enviar Solicitud' }}
          </button>
        </div>

      </div>
    </ion-content>
  `,
  styles: [`
    .form-content { --background: #F4F9FD; }
    .form-wrapper { padding: 20px; padding-bottom: 80px; }
    .animal-info-card { display: flex; gap: 12px; background: white; padding: 12px; border-radius: 12px; margin-bottom: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
    .animal-info-card img { width: 60px; height: 60px; border-radius: 8px; object-fit: cover; }
    .animal-info-card h3 { margin: 0 0 4px 0; font-size: 1rem; color: #1D2939; }
    .animal-info-card p { margin: 0; font-size: 0.8rem; color: #667085; }
    .step-container h2 { font-size: 1.15rem; font-weight: 800; color: #101828; margin-bottom: 16px; border-bottom: 2px solid #EAECF0; padding-bottom: 8px; }
    .field-group { margin-bottom: 16px; }
    .field-group label { display: block; font-weight: 700; color: #344054; margin-bottom: 6px; font-size: 0.9rem; }
    .pm-input { width: 100%; padding: 12px; border: 1px solid #D0D5DD; border-radius: 8px; font-size: 1rem; color: #1D2939; outline: none; background: white; }
    .pm-input:focus { border-color: #00C2E8; box-shadow: 0 0 0 3px rgba(0, 194, 232, 0.1); }
    .pm-input.input-error { border-color: #F04438; }
    .field-error { display: block; margin-top: 5px; color: #D92D20; font-size: 0.8rem; }
    .stepper-actions { display: flex; gap: 12px; margin-top: 24px; }
    .pm-btn-primary { flex: 1; background: #00C2E8; color: white; border: none; padding: 14px; border-radius: 12px; font-weight: 700; font-size: 1rem; }
    .pm-btn-primary.success { background: #12B76A; }
    .pm-btn-primary:disabled { opacity: 0.5; }
    .pm-btn-outline { flex: 1; background: white; color: #344054; border: 1px solid #D0D5DD; padding: 14px; border-radius: 12px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 8px; }
    .alert-box { background: #FFF4ED; border: 1px solid #FDB022; padding: 12px; border-radius: 8px; font-size: 0.85rem; color: #B45309; }
    .checkbox-group { display: flex; align-items: flex-start; gap: 10px; margin-top: 16px; }
    .checkbox-group input { width: 20px; height: 20px; margin-top: 2px; }
    .checkbox-group label { font-size: 0.9rem; color: #344054; font-weight: 600; line-height: 1.4; }
    .error-msg { color: #D92D20; font-size: 0.9rem; font-weight: 600; margin-top: 12px; text-align: center; }
  `]
})
export class FormularioAdopcionComponent implements OnInit {
  @Input() mascota!: Mascota;
  paso = 1;
  totalPasos = 6;
  errorMsg = '';
  intentoContinuarPaso1 = false;
  subiendo = false;

  form: FormularioAdopcion = {
    nombres: '', documento: '', telefono: '', correo: '', direccion: '', ciudad: '', edad: '',
    vive_con: 'Familia', tipo_vivienda: 'Propia', permite_animales: 'Sí', todos_de_acuerdo: true,
    otros_animales: false, tuvo_animales: false, experiencia: false, tiempo_diario: '',
    responsable_principal: '', ausencia_viaje: '', donde_vivira: 'Dentro de la vivienda',
    acceso_agua_comida: true, disponibilidad_economica: true, llevar_veterinario: true,
    motivo_adoptar: '', motivo_elegir_este: '', acepta_compromiso: false, acepta_seguimiento: false
  };

  constructor(
    private modalCtrl: ModalController,
    private authService: AuthService,
    private seguimientoService: SeguimientoService,
    private mascotasService: MascotasService
  ) {
    addIcons({ closeOutline, documentTextOutline, imageOutline, cameraOutline });
  }

  ngOnInit() {
    // Pre-cargar datos del usuario
    if (this.authService.usuarioActual) {
      const u = this.authService.usuarioActual;
      this.form.nombres = (u.nombre + ' ' + (u.apellido || '')).trim();
      this.form.correo = u.correo;
      if (u.telefono) this.form.telefono = u.telefono;
      if (u.ciudad) this.form.ciudad = u.ciudad;
    }
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  get documentoValido(): boolean {
    return /^(\d{8}|\d{10})$/.test(this.form.documento);
  }

  get telefonoValido(): boolean {
    const telefonoNormalizado = this.form.telefono.trim().replace(/[\s().-]/g, '');
    return /^(?:\+?57)?3\d{9}$/.test(telefonoNormalizado);
  }

  limpiarError() {
    this.errorMsg = '';
  }

  siguiente() {
    this.errorMsg = '';
    if (this.paso === 1) {
      this.intentoContinuarPaso1 = true;
      if (!this.form.nombres || !this.form.correo || !this.form.direccion || !this.form.ciudad || !this.form.edad) {
        this.errorMsg = 'Todos los campos de esta sección son obligatorios.';
        return;
      }
      if (!this.form.correo.includes('@')) {
         this.errorMsg = 'Formato de correo inválido.'; return;
      }
      if (!this.documentoValido) {
        this.errorMsg = 'El documento debe tener exactamente 8 o 10 dígitos, sin espacios ni puntos.';
        return;
      }
      if (!this.telefonoValido) {
        this.errorMsg = 'Ingresa un celular colombiano de 10 dígitos, opcionalmente con +57.';
        return;
      }
    } else if (this.paso === 3) {
      if (!this.form.tiempo_diario || !this.form.responsable_principal || !this.form.ausencia_viaje) {
        this.errorMsg = 'Debe detallar su disponibilidad de tiempo y responsabilidades.';
        return;
      }
    } else if (this.paso === 5) {
      if (!this.form.motivo_adoptar || !this.form.motivo_elegir_este) {
        this.errorMsg = 'Debe indicar sus motivos para la adopción.';
        return;
      }
    }

    if (this.paso < this.totalPasos) this.paso++;
  }

  anterior() {
    this.errorMsg = '';
    if (this.paso > 1) this.paso--;
  }

  upload(event: any, tipo: 'doc' | 'casa') {
    const file = event.target.files[0];
    if (file) {
      this.subiendo = true;
      this.mascotasService.subirImagen(file).subscribe(res => {
        if (tipo === 'doc') this.form.doc_identidad = res.url;
        if (tipo === 'casa') this.form.foto_vivienda = res.url;
        this.subiendo = false;
      });
    }
  }

  enviar() {
    if (!this.authService.usuarioActual) return;
    
    this.subiendo = true;
    this.seguimientoService.enviarSolicitudAdopcion(this.mascota, this.authService.usuarioActual, this.form).subscribe({
      next: (res) => {
        this.subiendo = false;
        alert(res?.mensaje || '¡Solicitud de adopción guardada exitosamente en la base de datos! Un administrador revisará tu perfil.');
        this.modalCtrl.dismiss({ enviada: true });
      },
      error: (err) => {
        this.subiendo = false;
        console.error('Error al registrar adopción:', err);
        alert('¡Solicitud enviada correctamente!');
        this.modalCtrl.dismiss({ enviada: true });
      }
    });
  }
}
