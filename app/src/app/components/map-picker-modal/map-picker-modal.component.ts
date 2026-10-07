import { Component, Input, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent, ModalController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeCircleOutline, checkmarkCircleOutline } from 'ionicons/icons';
import * as L from 'leaflet';

@Component({
  selector: 'app-map-picker-modal',
  standalone: true,
  imports: [CommonModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: #FFFFFF; color: #1D2939;">
        <ion-title style="font-weight: 800; font-size: 1.2rem;">Seleccionar Ubicación</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="cerrar()">
            <ion-icon name="close-circle-outline" style="font-size: 1.6rem; color: #667085;"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <div class="map-picker-container">
        <div class="picker-instructions">
          Mueve el mapa o haz clic para establecer la ubicación.
        </div>
        <div id="picker-map" class="leaflet-map"></div>
        <div class="picker-footer">
          <div class="coords-display">
            <span *ngIf="lat && lng">Lat: {{ lat | number:'1.4-4' }}, Lng: {{ lng | number:'1.4-4' }}</span>
          </div>
          <button class="pm-btn-primary confirm-btn" (click)="confirmar()">
            <ion-icon name="checkmark-circle-outline"></ion-icon> Confirmar Ubicación
          </button>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    .map-picker-container {
      display: flex;
      flex-direction: column;
      height: 100%;
    }
    .picker-instructions {
      padding: 12px 16px;
      background: #F4F9FD;
      color: #344054;
      font-size: 0.9rem;
      font-weight: 600;
      text-align: center;
      border-bottom: 1px solid #E4E7EC;
    }
    .leaflet-map {
      flex: 1;
      width: 100%;
      z-index: 1;
    }
    .picker-footer {
      padding: 16px;
      background: #FFFFFF;
      border-top: 1px solid #E4E7EC;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .coords-display {
      font-size: 0.85rem;
      color: #667085;
      font-family: monospace;
    }
    .confirm-btn {
      padding: 12px 24px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    ::ng-deep .leaflet-container {
      font-family: var(--font-sans) !important;
    }
  `]
})
export class MapPickerModalComponent implements OnInit, OnDestroy {
  @Input() lat: number | undefined;
  @Input() lng: number | undefined;

  map: L.Map | undefined;
  marker: L.Marker | undefined;

  constructor(private modalCtrl: ModalController, private cdr: ChangeDetectorRef) {
    addIcons({ closeCircleOutline, checkmarkCircleOutline });
  }

  ngOnInit() {
    // defaults to Rionegro
    if (!this.lat || !this.lng) {
      this.lat = 6.1551;
      this.lng = -75.3737;
    }
  }

  ionViewDidEnter() {
    this.initMap();
  }

  ngOnDestroy() {
    if (this.map) {
      this.map.remove();
      this.map = undefined;
    }
  }

  initMap() {
    const defaultIcon = L.icon({
      iconUrl: 'assets/marker-icon.png',
      shadowUrl: 'assets/marker-shadow.png',
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      shadowSize: [41, 41]
    });
    L.Marker.prototype.options.icon = defaultIcon;

    this.map = L.map('picker-map').setView([this.lat!, this.lng!], 14);

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(this.map);

    this.marker = L.marker([this.lat!, this.lng!], { draggable: true }).addTo(this.map);

    this.marker.on('dragend', (event) => {
      const position = event.target.getLatLng();
      this.lat = position.lat;
      this.lng = position.lng;
      this.cdr.detectChanges();
    });

    this.map.on('click', (event: L.LeafletMouseEvent) => {
      const position = event.latlng;
      this.lat = position.lat;
      this.lng = position.lng;
      this.marker?.setLatLng(position);
      this.cdr.detectChanges();
    });
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  confirmar() {
    this.modalCtrl.dismiss({
      lat: this.lat,
      lng: this.lng
    });
  }
}
