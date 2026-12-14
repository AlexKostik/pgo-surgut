import React, { useEffect, useRef } from 'react';
import Map from 'ol/Map.js';
import View from 'ol/View.js';
import Overlay from 'ol/Overlay.js';
import TileLayer from 'ol/layer/Tile.js';
import OSM from 'ol/source/OSM.js';
import { fromLonLat, toLonLat } from 'ol/proj.js';
import 'ol/ol.css';

// OpenLayers принимает долготу первой. В формах сайта первой идёт широта.
const position = (point) => fromLonLat([point.lng, point.lat]);

export function StreetMap({ rows, point, choose, open, onFailure }) {
  const element = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    const source = new OSM();
    const map = new Map({
      target: element.current,
      layers: [new TileLayer({ source })],
      view: new View({ center: fromLonLat([73.4, 61.252]), zoom: 12, minZoom: 10, maxZoom: 19 }),
    });
    mapRef.current = map;
    const timeout = setTimeout(onFailure, 6500);
    source.once('tileloadend', () => clearTimeout(timeout));
    map.on('singleclick', (event) => {
      const [lng, lat] = toLonLat(event.coordinate);
      choose?.({ lat, lng });
    });
    return () => {
      clearTimeout(timeout);
      map.dispose();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    map.getOverlays().clear();
    for (const row of rows) {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'map-label ' + row.status;
      pin.textContent = String(row.id);
      pin.title = row.title;
      pin.setAttribute('aria-label', '№ ' + row.id + ' ' + row.title);
      pin.onclick = () => (choose ? choose(row) : open(row.id));
      map.addOverlay(
        new Overlay({ element: pin, position: position(row), positioning: 'center-center' }),
      );
    }
    if (point) {
      const target = document.createElement('span');
      target.className = 'target';
      map.addOverlay(
        new Overlay({
          element: target,
          position: position(point),
          positioning: 'center-center',
          stopEvent: false,
        }),
      );
      map.getView().setCenter(position(point));
    }
  }, [rows, point, choose, open]);
  return <div ref={element} className="tiles" />;
}
