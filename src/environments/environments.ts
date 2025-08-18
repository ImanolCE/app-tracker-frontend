export const environment = {
  production: false,

  // HTTP
  apiBase: 'http://localhost:4000/api',

  // Socket
  socketUrl: 'http://localhost:4000',

    // intervalo con el que el Delivery envía su ubicación (ms)
  locationIntervalMs: 10_000,

  // Leaflet
  map: {
    tileUrl: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
};
