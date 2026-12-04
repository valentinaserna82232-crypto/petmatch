import { Component, OnInit, OnDestroy, AfterViewInit, ChangeDetectorRef, ElementRef, Input, NgZone, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { 
  IonHeader, 
  IonToolbar, 
  IonTitle, 
  IonContent, 
  IonButton,
  IonButtons, 
  IonIcon,
  ModalController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { filterOutline, refreshOutline, locationOutline, optionsOutline, closeOutline } from 'ionicons/icons';
import * as L from 'leaflet';
import { MascotasService, Mascota } from '../services/mascotas.service';
import { MascotaModalComponent } from '../components/mascota-modal/mascota-modal.component';
import { LugarAyudaDetalleModalComponent } from '../components/lugar-ayuda-detalle-modal/lugar-ayuda-detalle-modal.component';
import { CATEGORIAS_AYUDA, CategoriaAyuda, LugarAyuda, RedAyudaService } from '../services/red-ayuda.service';

// Define marker colors based on category
const CATEGORY_COLORS: { [key: string]: string } = {
  'adopcion': '#10b981', // green (Adopción)
  'perdido': '#3b82f6',  // blue (Perdido)
  'encontrado': '#f97316', // orange (Encontrado)
  'presunto_abandono': '#8b5cf6', // purple (Abandonado)
  'maltrato': '#ef4444' // red (Posible maltrato)
};

interface MapMarker {
  id: number;
  lat: number;
  lng: number;
  mascota: Mascota;
  category: string;
}

@Component({
  selector: 'app-mapa',
  templateUrl: './mapa.page.html',
  styleUrls: ['./mapa.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonContent, IonButton, IonButtons, IonIcon]
})
export class MapaPage implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('mapContainer') mapContainer: ElementRef<HTMLDivElement> | undefined;
  map: L.Map | undefined;
  markerClusterGroup: L.LayerGroup | undefined;
  helpMarkerLayer: L.LayerGroup | undefined;
  userMarker: L.Marker | undefined;
  userCircle: L.Circle | undefined;
  userLat: number | undefined;
  userLng: number | undefined;
  
  mascotas: Mascota[] = [];
  mapMarkers: MapMarker[] = [];
  lugaresAyuda: LugarAyuda[] = [];
  readonly categoriasAyuda = CATEGORIAS_AYUDA;
  mostrarLugaresAyuda = true;
  borradorMostrarLugaresAyuda = true;
  filtrosLugarAyuda: Record<CategoriaAyuda, boolean> = {
    fundacion: true,
    veterinaria: true,
    hogar_paso: true,
    refugio: true,
    policia_ambiental: true,
    gelma: true,
    centro_atencion: true,
    otros: true
  };
  borradorFiltrosLugarAyuda: Record<CategoriaAyuda, boolean> = { ...this.filtrosLugarAyuda };
  errorLugaresAyuda = '';
  private marcadoresAyuda = new Map<number, L.Marker>();
  private lugarAyudaPendienteId: number | null = null;
  
  // Filters
  filtroEspecie: string = 'Todas';
  filtroZona: string = 'Todas';
  filtroEstado: string = 'Todos';
  filtroFechaDesde = '';
  filtroFechaHasta = '';
  borradorFiltroEspecie = 'Todas';
  borradorFiltroZona = 'Todas';
  borradorFiltroEstado = 'Todos';
  borradorFiltroFechaDesde = '';
  borradorFiltroFechaHasta = '';

  filtrosAbiertos: boolean = false;

  // Selección de Ubicación
  @Input() modoSeleccion: boolean = false;
  @Input() startLat: number | undefined;
  @Input() startLng: number | undefined;
  selectionMarker: L.Marker | undefined;
  busquedaDireccion = '';
  sugerenciasMapa: Array<{ display_name: string; lat: string; lon: string }> = [];
  private temporizadorMapa: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private mascotasService: MascotasService,
    private redAyudaService: RedAyudaService,
    private modalCtrl: ModalController,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
    private route: ActivatedRoute,
    private router: Router
  ) {
    addIcons({ filterOutline, refreshOutline, locationOutline, optionsOutline, closeOutline });
  }

  ngOnInit() {
    this.mascotasService.cargarMascotas();
    this.mascotasService.mascotas$.subscribe(lista => {
      this.mascotas = lista;
      this.buildRealCoordinateMarkers();
      this.renderMarkers();
      this.cdr.detectChanges();
    });

    this.route.queryParamMap.subscribe(params => {
      const id = Number(params.get('lugarAyuda'));
      this.lugarAyudaPendienteId = Number.isInteger(id) && id > 0 ? id : null;
      this.centrarLugarAyudaPendiente();
    });

    if (!this.modoSeleccion) {
      this.redAyudaService.listar().subscribe({
        next: lugares => {
          this.lugaresAyuda = lugares;
          this.errorLugaresAyuda = '';
          this.renderHelpMarkers();
          this.centrarLugarAyudaPendiente();
          this.cdr.detectChanges();
        },
        error: error => {
          this.errorLugaresAyuda = error?.error?.mensaje || 'No se pudieron cargar los lugares de ayuda.';
          this.cdr.detectChanges();
        }
      });
    }
  }

  ngAfterViewInit() {
    // ionViewDidEnter no se dispara cuando el componente se abre como modal.
    // En modo selección (modal), inicializamos el mapa después de que el DOM esté listo.
    if (this.modoSeleccion) {
      setTimeout(() => {
        if (!this.map) {
          this.initMap();
        }
        this.map?.invalidateSize();
      }, 300);
    }
  }

  ionViewDidEnter() {
    if (!this.map) {
      this.initMap();
    }
    requestAnimationFrame(() => this.map?.invalidateSize());
    this.locateUser();
  }

  ngOnDestroy() {
    if (this.temporizadorMapa) clearTimeout(this.temporizadorMapa);
    if (this.map) {
      this.map.remove();
      this.map = undefined;
    }
  }

  buildRealCoordinateMarkers() {
    this.mapMarkers = this.mascotas.flatMap(m => {
      const coordenadas = this.coordenadasValidas(m);
      if (!coordenadas) return [];
      const { lat, lng } = coordenadas;
      return [{ id: m.id, lat, lng, mascota: m, category: this.getCategory(m) }];
    });
  }

  private coordenadasValidas(mascota: Mascota): { lat: number; lng: number } | null {
    if (mascota.lat === undefined || mascota.lat === null || mascota.lng === undefined || mascota.lng === null) {
      return null;
    }
    const lat = Number(mascota.lat);
    const lng = Number(mascota.lng);
    return Number.isFinite(lat) && Number.isFinite(lng) &&
      lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
      ? { lat, lng }
      : null;
  }

  get mascotasSinCoordenadas(): number {
    return this.mascotas.filter(mascota => !this.coordenadasValidas(mascota)).length;
  }

  get especiesDisponibles(): string[] {
    return [...new Set(this.mascotas.map(m => m.especie?.trim()).filter((value): value is string => !!value))]
      .sort((a, b) => a.localeCompare(b));
  }

  get zonasDisponibles(): string[] {
    return [...new Set(this.mascotas.map(m => this.obtenerZona(m.ubicacion)).filter((value): value is string => !!value))]
      .sort((a, b) => a.localeCompare(b));
  }

  private obtenerZona(ubicacion: string | undefined): string | null {
    const zona = ubicacion?.trim().replace(/\s+/g, ' ');
    return zona && zona.toLowerCase() !== 'no especificada' ? zona : null;
  }

  getCategory(m: Mascota): string {
    if (m.estado === 'Disponible para adopción' || m.estado === 'En proceso de adopción') {
      return 'adopcion';
    }
    if (m.tipo_caso === 'maltrato' || m.tipo_caso === 'presunto_maltrato') return 'maltrato';
    if (m.tipo_caso === 'presunto_abandono') return 'presunto_abandono';
    if (m.tipo_caso === 'encontrado') return 'encontrado';
    if (m.tipo_caso === 'perdido') return 'perdido';
    return 'adopcion'; // fallback
  }

  get filteredMarkers() {
    return this.mapMarkers.filter(marker => {
      // Filtro Especie
      if (this.filtroEspecie !== 'Todas' && (marker.mascota.especie || '').toLowerCase() !== this.filtroEspecie.toLowerCase()) {
        return false;
      }

      const zona = this.obtenerZona(marker.mascota.ubicacion);
      if (this.filtroZona !== 'Todas' && zona !== this.filtroZona) return false;

      if (this.filtroFechaDesde || this.filtroFechaHasta) {
        const fecha = (marker.mascota.fecha_reporte || marker.mascota.fecha_registro || '').slice(0, 10);
        if (!fecha || (this.filtroFechaDesde && fecha < this.filtroFechaDesde) ||
            (this.filtroFechaHasta && fecha > this.filtroFechaHasta)) {
          return false;
        }
      }
      
      // Filtro Estado/Categoría
      if (this.filtroEstado !== 'Todos') {
        const estadoFilterMap: any = {
          'Adopción': 'adopcion',
          'Perdido': 'perdido',
          'Encontrado': 'encontrado',
          'Abandonado': 'presunto_abandono',
          'Posible maltrato': 'maltrato'
        };
        const targetCat = estadoFilterMap[this.filtroEstado];
        if (marker.category !== targetCat) {
          return false;
        }
      }
      
      return true;
    });
  }

  get filteredLugaresAyuda(): LugarAyuda[] {
    if (!this.mostrarLugaresAyuda) return [];
    return this.lugaresAyuda.filter(lugar =>
      this.filtrosLugarAyuda[lugar.categoria] &&
      lugar.lat !== null && lugar.lng !== null &&
      Number.isFinite(lugar.lat) && Number.isFinite(lugar.lng)
    );
  }

  get lugaresAyudaSinCoordenadas(): number {
    return this.lugaresAyuda.filter(lugar => lugar.lat === null || lugar.lng === null).length;
  }

  initMap() {
    const mapElement = this.mapContainer?.nativeElement;
    if (!mapElement || this.map) return;

    let initialLat = 6.1551;
    let initialLng = -75.3737;
    let initialZoom = 13;

    if (this.modoSeleccion && this.startLat !== undefined && this.startLng !== undefined) {
      initialLat = this.startLat;
      initialLng = this.startLng;
      initialZoom = 15;
    }

    this.map = L.map(mapElement).setView([initialLat, initialLng], initialZoom);
    
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(this.map);
    
    this.markerClusterGroup = L.layerGroup().addTo(this.map);
    if (!this.modoSeleccion) {
      this.helpMarkerLayer = L.layerGroup().addTo(this.map);
    }
    
    // Fix for Leaflet default icon issues in Angular/Webpack
    const iconRetinaUrl = 'assets/marker-icon-2x.png';
    const iconUrl = 'assets/marker-icon.png';
    const shadowUrl = 'assets/marker-shadow.png';
    const iconDefault = L.icon({
      iconRetinaUrl,
      iconUrl,
      shadowUrl,
      iconSize: [25, 41],
      iconAnchor: [12, 41],
      popupAnchor: [1, -34],
      tooltipAnchor: [16, -28],
      shadowSize: [41, 41]
    });
    L.Marker.prototype.options.icon = iconDefault;

    if (this.modoSeleccion) {
      if (this.startLat !== undefined && this.startLng !== undefined) {
        this.colocarMarcadorSeleccion(this.startLat, this.startLng);
      }
      this.map.on('click', (e: L.LeafletMouseEvent) => {
        this.colocarMarcadorSeleccion(e.latlng.lat, e.latlng.lng);
      });
    } else {
      this.renderMarkers();
      this.renderHelpMarkers();
      this.centrarLugarAyudaPendiente();
    }
  }

  colocarMarcadorSeleccion(lat: number, lng: number) {
    if (!this.map) return;
    if (this.selectionMarker) {
      this.selectionMarker.setLatLng([lat, lng]);
    } else {
      this.selectionMarker = L.marker([lat, lng], { draggable: true }).addTo(this.map);
      this.selectionMarker.on('dragend', (event) => {
        const position = event.target.getLatLng();
        this.selectionMarker?.setLatLng(position);
        this.cdr.detectChanges();
      });
    }
    this.cdr.detectChanges();
  }

  buscarDireccionEnMapa(texto: string) {
    this.busquedaDireccion = texto;
    this.sugerenciasMapa = [];
    if (this.temporizadorMapa) clearTimeout(this.temporizadorMapa);

    const consulta = texto.trim();
    if (consulta.length < 3) return;

    this.temporizadorMapa = setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&accept-language=es&countrycodes=co&limit=5&q=${encodeURIComponent(consulta)}`;
        const response = await fetch(url);
        const resultados = await response.json();
        this.sugerenciasMapa = Array.isArray(resultados) ? resultados : [];
        this.cdr.detectChanges();
      } catch {
        this.sugerenciasMapa = [];
      }
    }, 400);
  }

  seleccionarDireccionEnMapa(sugerencia: { display_name: string; lat: string; lon: string }) {
    const lat = Number(sugerencia.lat);
    const lng = Number(sugerencia.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    this.busquedaDireccion = sugerencia.display_name;
    this.sugerenciasMapa = [];
    this.map?.setView([lat, lng], 16);
    this.colocarMarcadorSeleccion(lat, lng);
  }

  cancelarSeleccion() {
    this.modalCtrl.dismiss();
  }

  confirmarSeleccion() {
    if (this.selectionMarker) {
      const pos = this.selectionMarker.getLatLng();
      this.modalCtrl.dismiss({
        lat: pos.lat,
        lng: pos.lng
      });
    }
  }

  locateUser() {
    if (!navigator.geolocation) {
      console.warn('Geolocation is not supported by your browser');
      return;
    }
    
    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.userLat = position.coords.latitude;
        this.userLng = position.coords.longitude;
        const accuracy = position.coords.accuracy;
        
        if (this.map) {
          if (this.userMarker) {
            this.map.removeLayer(this.userMarker);
          }
          if (this.userCircle) {
            this.map.removeLayer(this.userCircle);
          }
          
          this.userMarker = L.marker([this.userLat, this.userLng], {
            icon: L.divIcon({
              className: 'pm-user-location-marker',
              html: `<div style="width: 16px; height: 16px; background-color: #2563eb; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 4px rgba(0,0,0,0.4);"></div>`,
              iconSize: [16, 16],
              iconAnchor: [8, 8]
            })
          }).addTo(this.map).bindPopup('Tu ubicación actual');
          
          this.userCircle = L.circle([this.userLat, this.userLng], {
            radius: accuracy,
            color: '#3b82f6',
            fillColor: '#3b82f6',
            fillOpacity: 0.15,
            weight: 1
          }).addTo(this.map);
          
          // Opcional: centrar el mapa en el usuario (descomentar si se desea)
          // this.map.setView([this.userLat, this.userLng], 14);
          
        }
      },
      (error) => {
        console.warn('Error getting location', error);
      },
      { enableHighAccuracy: true }
    );
  }

  createCustomIcon(color: string) {
    const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512" width="30" height="40">
      <path fill="${color}" d="M172.268 501.67C26.97 291.031 0 269.413 0 192 0 85.961 85.961 0 192 0s192 85.961 192 192c0 77.413-26.97 99.031-172.268 309.67-9.535 13.774-29.93 13.773-39.464 0zM192 272c44.183 0 80-35.817 80-80s-35.817-80-80-80-80 35.817-80 80 35.817 80 80 80z"/>
    </svg>`;
    
    return L.divIcon({
      className: 'custom-map-marker',
      html: svgIcon,
      iconSize: [30, 40],
      iconAnchor: [15, 40],
      popupAnchor: [0, -40]
    });
  }

  renderMarkers() {
    if (!this.map || !this.markerClusterGroup) return;
    
    this.markerClusterGroup.clearLayers();
    
    const markersToRender = this.filteredMarkers;
    
    markersToRender.forEach(m => {
      const color = CATEGORY_COLORS[m.category] || '#9ca3af';
      
      const marker = L.marker([m.lat, m.lng], {
        icon: this.createCustomIcon(color)
      });
      
      // Popup HTML content with a button that has a specific ID so we can bind a click event
      const popupContent = document.createElement('div');
      popupContent.className = 'pm-map-popup';
      popupContent.innerHTML = `
        <div class="popup-img-wrapper">
          <img src="${m.mascota.imagen}" alt="${m.mascota.nombre}">
          <span class="popup-badge" style="background: ${color}">${this.formatCategoryName(m.category)}</span>
        </div>
        <div class="popup-info">
          <h3>${m.mascota.nombre}</h3>
          <p class="popup-spec"><strong>${m.mascota.especie}</strong></p>
          <p class="popup-loc"><ion-icon name="location-outline"></ion-icon> ${m.mascota.ubicacion}</p>
          <button id="btn-detail-${m.id}" class="popup-btn">Ver detalle</button>
        </div>
      `;
      
      const detailBtn = popupContent.querySelector('.popup-btn');
      if (detailBtn) {
        detailBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.ngZone.run(() => {
            this.abrirDetalle(m.mascota);
          });
        });
      }
      
      // Agregamos evento al botón del popup luego de crearlo
      marker.bindPopup(popupContent);
      
      marker.on('popupopen', () => {
        const btn = document.getElementById(`btn-detail-${m.id}`);
        if (btn) {
          btn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.ngZone.run(() => {
              this.abrirDetalle(m.mascota);
            });
          };
        }
      });
      
      this.markerClusterGroup?.addLayer(marker);
    });

    if (markersToRender.length === 1) {
      this.map.setView([markersToRender[0].lat, markersToRender[0].lng], 14);
    } else if (markersToRender.length > 1) {
      const positions = markersToRender.map(marker => [marker.lat, marker.lng] as L.LatLngTuple);
      this.map.fitBounds(L.latLngBounds(positions), { padding: [36, 36], maxZoom: 13 });
    }
  }

  private createHelpIcon(color: string): L.DivIcon {
    return L.divIcon({
      className: 'help-place-marker',
      html: `<span class="help-place-marker__shape" style="--help-marker-color:${color}" aria-hidden="true">♥</span>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
      popupAnchor: [0, -18]
    });
  }

  private createHelpPopup(lugar: LugarAyuda, color: string): HTMLElement {
    const popup = document.createElement('div');
    popup.className = 'help-map-popup';

    const badge = document.createElement('span');
    badge.className = 'help-map-popup__category';
    badge.style.backgroundColor = color;
    badge.textContent = this.nombreCategoriaAyuda(lugar.categoria);

    const title = document.createElement('h3');
    title.textContent = lugar.nombre;

    const address = document.createElement('p');
    address.textContent = [lugar.direccion, lugar.barrio_vereda, lugar.municipio, lugar.departamento].filter(Boolean).join(', ');
    popup.append(badge, title, address);

    if (lugar.telefono) {
      const phone = document.createElement('a');
      phone.href = `tel:${lugar.telefono}`;
      phone.textContent = lugar.telefono;
      popup.append(phone);
    }

    const description = document.createElement('p');
    description.textContent = lugar.descripcion;
    popup.append(description);

    const actions = document.createElement('div');
    actions.className = 'help-map-popup__actions';
    const details = document.createElement('button');
    details.type = 'button';
    details.textContent = 'Ver detalles';
    details.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      this.ngZone.run(() => void this.abrirDetalleLugar(lugar));
    });

    const directions = document.createElement('a');
    directions.href = `https://www.google.com/maps/dir/?api=1&destination=${lugar.lat},${lugar.lng}`;
    directions.target = '_blank';
    directions.rel = 'noopener noreferrer';
    directions.textContent = 'Indicaciones';
    actions.append(details, directions);
    popup.append(actions);
    return popup;
  }

  renderHelpMarkers() {
    if (!this.map || !this.helpMarkerLayer || this.modoSeleccion) return;
    this.helpMarkerLayer.clearLayers();
    this.marcadoresAyuda.clear();

    for (const lugar of this.filteredLugaresAyuda) {
      if (lugar.lat === null || lugar.lng === null) continue;
      const color = this.colorCategoriaAyuda(lugar.categoria);
      const marker = L.marker([lugar.lat, lugar.lng], { icon: this.createHelpIcon(color) });
      marker.bindPopup(this.createHelpPopup(lugar, color));
      this.helpMarkerLayer.addLayer(marker);
      this.marcadoresAyuda.set(lugar.id, marker);
    }
  }

  private centrarLugarAyudaPendiente() {
    const id = this.lugarAyudaPendienteId;
    if (id === null || !this.map || this.modoSeleccion) return;
    const lugar = this.lugaresAyuda.find(item => item.id === id);
    if (!lugar || lugar.lat === null || lugar.lng === null) return;

    this.mostrarLugaresAyuda = true;
    this.filtrosLugarAyuda[lugar.categoria] = true;
    this.renderHelpMarkers();
    const marker = this.marcadoresAyuda.get(id);
    if (!marker) return;

    this.map.setView([lugar.lat, lugar.lng], 16);
    marker.openPopup();
    this.lugarAyudaPendienteId = null;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { lugarAyuda: null },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  cambiarFiltroLugarAyuda(categoria: CategoriaAyuda, event: Event) {
    this.borradorFiltrosLugarAyuda[categoria] = (event.target as HTMLInputElement).checked;
  }

  nombreCategoriaAyuda(categoria: CategoriaAyuda): string {
    return this.categoriasAyuda.find(item => item.id === categoria)?.nombre || 'Otros';
  }

  colorCategoriaAyuda(categoria: CategoriaAyuda): string {
    return this.categoriasAyuda.find(item => item.id === categoria)?.color || '#64748b';
  }

  contarLugaresAyuda(categoria: CategoriaAyuda): number {
    return this.lugaresAyuda.filter(lugar =>
      lugar.categoria === categoria && lugar.lat !== null && lugar.lng !== null
    ).length;
  }

  formatCategoryName(cat: string): string {
    switch (cat) {
      case 'adopcion': return 'En Adopción';
      case 'perdido': return 'Perdido';
      case 'encontrado': return 'Encontrado';
      case 'presunto_abandono': return 'Abandono';
      case 'maltrato': return 'Maltrato';
      default: return 'Reporte';
    }
  }

  aplicarFiltros() {
    this.filtroEspecie = this.borradorFiltroEspecie;
    this.filtroZona = this.borradorFiltroZona;
    this.filtroEstado = this.borradorFiltroEstado;
    this.filtroFechaDesde = this.borradorFiltroFechaDesde;
    this.filtroFechaHasta = this.borradorFiltroFechaHasta;
    this.mostrarLugaresAyuda = this.borradorMostrarLugaresAyuda;
    this.filtrosLugarAyuda = { ...this.borradorFiltrosLugarAyuda };
    this.filtrosAbiertos = false;
    this.renderMarkers();
    this.renderHelpMarkers();
    this.cdr.detectChanges();
  }

  limpiarFiltros() {
    this.borradorFiltroEspecie = 'Todas';
    this.borradorFiltroZona = 'Todas';
    this.borradorFiltroEstado = 'Todos';
    this.borradorFiltroFechaDesde = '';
    this.borradorFiltroFechaHasta = '';
    this.borradorMostrarLugaresAyuda = true;
    for (const categoria of this.categoriasAyuda) {
      this.borradorFiltrosLugarAyuda[categoria.id] = true;
    }
    this.aplicarFiltros();
  }

  toggleFiltros() {
    if (!this.filtrosAbiertos) {
      this.borradorFiltroEspecie = this.filtroEspecie;
      this.borradorFiltroZona = this.filtroZona;
      this.borradorFiltroEstado = this.filtroEstado;
      this.borradorFiltroFechaDesde = this.filtroFechaDesde;
      this.borradorFiltroFechaHasta = this.filtroFechaHasta;
      this.borradorMostrarLugaresAyuda = this.mostrarLugaresAyuda;
      this.borradorFiltrosLugarAyuda = { ...this.filtrosLugarAyuda };
    }
    this.filtrosAbiertos = !this.filtrosAbiertos;
  }

  async abrirDetalle(mascota: Mascota) {
    const modal = await this.modalCtrl.create({
      component: MascotaModalComponent,
      componentProps: { mascota },
      cssClass: 'modal-mascota'
    });
    await modal.present();
  }

  async abrirDetalleLugar(lugar: LugarAyuda) {
    const modal = await this.modalCtrl.create({
      component: LugarAyudaDetalleModalComponent,
      componentProps: { lugar },
      cssClass: 'modal-lugar-ayuda'
    });
    await modal.present();
  }
}
