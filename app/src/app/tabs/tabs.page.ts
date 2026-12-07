import { Component, EnvironmentInjector, inject } from '@angular/core';
import { IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel, IonAlert } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { home, paw, pawOutline, person, heart, map, heartCircleOutline, informationCircleOutline } from 'ionicons/icons';

@Component({
  selector: 'app-tabs',
  templateUrl: 'tabs.page.html',
  styleUrls: ['tabs.page.scss'],
  standalone: true,
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel, IonAlert],
})
export class TabsPage {
  public environmentInjector = inject(EnvironmentInjector);
  acercaAbierto = false;

  constructor() {
    addIcons({ home, paw, pawOutline, person, heart, map, heartCircleOutline, informationCircleOutline });
  }
}
