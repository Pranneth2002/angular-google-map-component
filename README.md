IMPORTANT!!!    =====> YOU HAVE TO GET THE GOOGLE MAP API KEY BEFORE ENABLE THIS MAP 


 // app.module.ts

  in this   app.module.ts don't forget to update declarations array 

  @NgModule({
  declarations: [
    GoogleMapSearchComponent  // <====== add the name of reusable component make avilable in angular platform
  ]
  })

//Add this code html and code base in to your parent component (In Angular platform) after get the clone of angular-google-component folder in to your project folder.
html


<app-google-map-search
  [apiKey]="'YOUR-GOOGLEMAP-API-KEY'"
  (locationSelected)="onLocationPicked($event)"
  (shapeDrawn)="onShapeDrawn($event)"
></app-google-map-search>

<div class="location-info">
  <p><strong>Latitude:</strong> {{ selectedLocation?.lat }}</p>
  <p><strong>Longitude:</strong> {{ selectedLocation?.lng }}</p>
  <p><strong>Name:</strong> {{ selectedLocation?.name }}</p>
</div>

ts

//this is a global varriable

  selectedLocation: { lat: number; lng: number; name: string } | null = null;

//inside the  component class (methods)

  onLocationPicked(event: { lat: number; lng: number; name: string }) {

    this.selectedLocation = event;

    console.log('Selected Location:', event);
  }
  onShapeDrawn(event: { type: string; coordinates: any }) {
    console.log('User drew shape:', event);
  }


