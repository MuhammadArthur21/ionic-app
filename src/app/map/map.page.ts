import { Component, OnInit, inject } from '@angular/core';
import * as L from 'leaflet';
import { DataService } from '../data.service';
import { AlertController } from '@ionic/angular';
import { Router } from '@angular/router';
import { Geolocation } from '@capacitor/geolocation';

@Component({
  selector: 'app-map',
  templateUrl: './map.page.html',
  styleUrls: ['./map.page.scss'],
  standalone: false,
})
export class MapPage implements OnInit {
  private dataService = inject(DataService);
  map!: L.Map;
  markerLayer = L.layerGroup();
  allPoints: any = null;
  searchQuery: string = '';

  constructor(private alertController: AlertController, private router: Router) { }

  async locateUser() {
    const coordinates = await Geolocation.getCurrentPosition();
    const lat = coordinates.coords.latitude;
    const lng = coordinates.coords.longitude;
    this.map.setView([lat, lng], 15);
    L.marker([lat, lng]).addTo(this.map).bindPopup('Your Location').openPopup();
  }

  async loadPoints() {
    // Fetch only once
    if (this.allPoints) {
      this.redrawMarkers();
      return;
    }
    const points: any = await this.dataService.getPoints();
    this.allPoints = points;
    this.redrawMarkers();
  }

  redrawMarkers() {
    this.markerLayer.clearLayers();
    if (!this.allPoints) {
      return;
    }

    const query = this.searchQuery.toLowerCase();
    let pointsToRender = this.allPoints;

    if (query) {
      pointsToRender = {};
      for (const key in this.allPoints) {
        if (this.allPoints.hasOwnProperty(key)) {
          const point = this.allPoints[key];
          if (point.name.toLowerCase().includes(query)) {
            pointsToRender[key] = point;
          }
        }
      }
    }

    for (const key in pointsToRender) {
      if (pointsToRender.hasOwnProperty(key)) {
        const point = pointsToRender[key];
        const coordinates = point.coordinates.split(',').map((c: string) => parseFloat(c));
        const marker = L.marker(coordinates as L.LatLngExpression).addTo(this.markerLayer);
        marker.bindPopup(`${point.name} 
          <ion-icon id="edit-btn-${key}" name="create-outline" style="color: blue; cursor: pointer;"></ion-icon>
          <ion-icon id="delete-btn-${key}" name="trash-outline" style="color: red; cursor: pointer;"></ion-icon>`);
      }
    }
    this.markerLayer.addTo(this.map);
  }

  async presentDeleteConfirm(key: string) {
    const alert = await this.alertController.create({
      header: 'Konfirmasi Hapus',
      message: 'Apakah Anda yakin ingin menghapus titik ini?',
      buttons: [
        {
          text: 'Batal',
          role: 'cancel',
          cssClass: 'secondary',
        }, {
          text: 'Hapus',
          handler: () => {
            this.dataService.deletePoint(key).then(() => {
              this.loadPoints();
            });
          }
        }
      ]
    });

    await alert.present();
  }

  ngOnInit() {
    if (!this.map) {
      setTimeout(() => {
        this.map = L.map('map').setView([-7.7956, 110.3695], 13);
        var osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors'
        });
        osm.addTo(this.map);

        // Esri World Imagery
        var esri = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
          attribution: 'ESRI'
        });

        // Layer control
        var baseMaps = {
          "OpenStreetMap": osm,
          "Esri World Imagery": esri
        };

        L.control.layers(baseMaps).addTo(this.map);

          // Load points from Firebase
          this.loadPoints();

          this.map.on('popupopen', (e) => {
            const popup = e.popup;
            const deleteBtn = popup.getElement()?.querySelector('[id^=delete-btn-]');
            if (deleteBtn) {
              deleteBtn.addEventListener('click', () => {
                const key = deleteBtn.id.split('-')[2];
                this.presentDeleteConfirm(key);
              });
            }
            const editBtn = popup.getElement()?.querySelector('[id^=edit-btn-]');
            if (editBtn) {
              editBtn.addEventListener('click', () => {
                const key = editBtn.id.split('-')[2];
                this.router.navigate(['/editpoint', key]);
              });
            }
          });
      });
    }
  }
}
