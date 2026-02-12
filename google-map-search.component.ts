import { Component, ElementRef, Input, OnInit, ViewChild, Output, EventEmitter } from '@angular/core';

declare var google: any;

@Component({
  selector: 'app-google-map-search',
  templateUrl: './google-map-search.component.html',
  styleUrls: ['./google-map-search.component.css']
})
export class GoogleMapSearchComponent implements OnInit {
  @ViewChild('mapContainer', { static: true }) mapContainer!: ElementRef;
  @ViewChild('searchInput', { static: true }) searchInput!: ElementRef;

  @Input() apiKey!: string;
  @Input() initialLat: number = 6.9271;
  @Input() initialLng: number = 79.8612;

  @Output() locationSelected = new EventEmitter<{ lat: number; lng: number; name: string }>();
  @Output() shapeDrawn = new EventEmitter<any>();

  map!: any;
  marker!: any;
  drawingManager!: any;

  // Track all shapes (both hardcoded and drawn)
  drawnShapes: Array<any> = [];
  selectedShape: any = null;
  streetView!: any;
  streetViewMode = false;
  ngOnInit() {
    this.loadGoogleMapsScript()
      .then(() => this.setInitialLocation())
      .catch(err => console.error('Google Maps failed to load', err));
  }

  loadGoogleMapsScript(): Promise<void> {
    return new Promise((resolve, reject) => {
      if ((window as any).google && (window as any).google.maps) return resolve();

      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${this.apiKey}&libraries=places,drawing`;
      script.async = true;
      script.defer = true;

      script.onload = () => {
        if ((window as any).google && (window as any).google.maps) resolve();
        else reject('Google Maps SDK loaded but google.maps is undefined');
      };

      script.onerror = () => reject('Failed to load Google Maps SDK');
      document.body.appendChild(script);
    });
  }

  private setInitialLocation() {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => this.initMap(pos.coords.latitude, pos.coords.longitude),
        () => this.initMap(this.initialLat, this.initialLng)
      );
    } else {
      this.initMap(this.initialLat, this.initialLng);
    }
  }

  private initMap(lat: number, lng: number) {
    const center = { lat, lng };
    this.map = new google.maps.Map(this.mapContainer.nativeElement, { center, zoom: 15 });

    this.marker = new google.maps.Marker({ position: center, map: this.map, draggable: true });
    this.locationSelected.emit({ lat, lng, name: 'Current Location' });

    // --- SEARCH BOX ---
    const searchBox = new google.maps.places.SearchBox(this.searchInput.nativeElement);
    this.map.controls[google.maps.ControlPosition.TOP_LEFT].push(this.searchInput.nativeElement);
    this.map.addListener('bounds_changed', () => searchBox.setBounds(this.map.getBounds()));
    searchBox.addListener('places_changed', () => this.onPlaceChanged(searchBox));

    // --- DRAWING TOOLS ---
    this.drawingManager = new google.maps.drawing.DrawingManager({
      drawingMode: null,
      drawingControl: true,
      drawingControlOptions: {
        position: google.maps.ControlPosition.TOP_RIGHT,
        drawingModes: ['polygon', 'polyline']
      },
      polygonOptions: { editable: true, draggable: true },
      polylineOptions: { editable: true, draggable: true }
    });
    this.drawingManager.setMap(this.map);

    // Capture drawn shapes
    google.maps.event.addListener(this.drawingManager, 'overlaycomplete', (event: any) => {
      const shape = event.overlay;
      const type = event.type;
      const coordinates = this.getShapeCoordinates(shape, type);

      this.drawnShapes.push(shape);
      this.shapeDrawn.emit({ type, coordinates });

      shape.setEditable(true);

      // Select shape on click
      google.maps.event.addListener(shape, 'click', () => this.selectShape(shape));
    });

    // --- STREET VIEW PANORAMA ---
    this.streetView = new google.maps.StreetViewPanorama(
      document.createElement("div"),
      {
        position: center,
        pov: { heading: 165, pitch: 0 },
        zoom: 1
      }
    );

    this.map.setStreetView(this.streetView);

// Click map → open street view if enabled
    this.map.addListener("click", (e: any) => {
      if (!this.streetViewMode) return;

      const pos = e.latLng;

      this.streetView.setPosition(pos);
      this.streetView.setVisible(true);
    });
  }

  private onPlaceChanged(searchBox: any) {
    const places = searchBox.getPlaces();
    if (!places || places.length === 0) return;
    const place = places[0];
    if (!place.geometry || !place.geometry.location) return;

    const location = place.geometry.location;
    this.marker.setMap(null);
    this.marker = new google.maps.Marker({ map: this.map, position: location, draggable: true });
    this.map.panTo(location);
    this.map.setZoom(16);

    this.locationSelected.emit({
      lat: location.lat(),
      lng: location.lng(),
      name: place.name || place.formatted_address
    });
  }

  private getShapeCoordinates(shape: any, type: string) {
    if (type === 'polygon' || type === 'polyline') {
      const path = shape.getPath();
      const coords: [number, number][] = [];
      for (let i = 0; i < path.getLength(); i++) {
        const pt = path.getAt(i);
        coords.push([pt.lng(), pt.lat()]);
      }
      return [coords]; // wrap as array of paths
    }
    return [];
  }
  goToCurrentLocation() {
    if (!navigator.geolocation) {
      alert("Geolocation not supported");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      position => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };

        // move map
        this.map.panTo(coords);
        this.map.setZoom(17);

        // move marker
        if (this.marker) this.marker.setMap(null);

        this.marker = new google.maps.Marker({
          position: coords,
          map: this.map,
          title: "You are here",
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: "#4285F4",
            fillOpacity: 1,
            strokeColor: "white",
            strokeWeight: 2
          }
        });

        this.locationSelected.emit({
          lat: coords.lat,
          lng: coords.lng,
          name: "Current Location"
        });
      },
      error => console.error(error),
      {
        enableHighAccuracy: true,   // ⭐ IMPORTANT
        timeout: 10000,
        maximumAge: 0
      }
    );
  }

  /** ----------------- NEW FUNCTIONALITY ----------------- */

  drawHardcodedPolygon() {
    const polygonCoords = [
      [79.861279, 6.927429],
      [79.861838, 6.927477],
      [79.861836, 6.927637],
      [79.861255, 6.927574],
      [79.861279, 6.927429]
    ].map(c => ({ lat: c[1], lng: c[0] }));

    const polygon = new google.maps.Polygon({
      paths: polygonCoords,
      editable: true,
      draggable: true,
      strokeColor: '#FF0000',
      strokeOpacity: 0.8,
      strokeWeight: 2,
      fillColor: '#FFAAAA',
      fillOpacity: 0.35
    });
    polygon.setMap(this.map);

    this.drawnShapes.push(polygon);
    this.selectShape(polygon);
  }

  drawHardcodedLine() {
    const lineCoords = [
      [79.863044, 6.927037],
      [79.863457, 6.927447]
    ].map(c => ({ lat: c[1], lng: c[0] }));

    const polyline = new google.maps.Polyline({
      path: lineCoords,
      editable: true,
      draggable: true,
      strokeColor: '#0000FF',
      strokeOpacity: 0.8,
      strokeWeight: 3
    });
    polyline.setMap(this.map);

    this.drawnShapes.push(polyline);
    this.selectShape(polyline);
  }

  /** ----------------- SELECT & REMOVE ----------------- */
  selectShape(shape: any) {
    this.selectedShape = shape;
    // Highlight selected shape
    if (shape.setOptions) shape.setOptions({ strokeWeight: 5 });
    this.drawnShapes.forEach(s => {
      if (s !== shape && s.setOptions) s.setOptions({ strokeWeight: s.strokeWeight || 2 });
    });
  }

  removeSelectedShape() {
    if (!this.selectedShape) return;
    this.selectedShape.setMap(null);
    this.drawnShapes = this.drawnShapes.filter(s => s !== this.selectedShape);
    this.selectedShape = null;
  }

  removeAllShapes() {
    this.drawnShapes.forEach(s => s.setMap(null));
    this.drawnShapes = [];
    this.selectedShape = null;
  }
  toggleStreetView() {
    this.streetViewMode = !this.streetViewMode;

    if (!this.streetViewMode) {
      this.streetView.setVisible(false);
    }
  }
}
