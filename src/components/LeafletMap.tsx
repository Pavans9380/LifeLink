import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface MapMarkerPoint {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle: string;
  kind: 'bank' | 'donor' | 'hospital' | 'camp';
  detail?: string;
}

interface LeafletMapProps {
  center: [number, number];
  zoom?: number;
  radiusKm?: number;
  markers: MapMarkerPoint[];
  heightClass?: string;
}

const MARKER_COLORS: Record<MapMarkerPoint['kind'], string> = {
  bank: '#172554',
  hospital: '#C62828',
  donor: '#16A34A',
  camp: '#D97706',
};

function createPinIcon(kind: MapMarkerPoint['kind']) {
  const color = MARKER_COLORS[kind];
  const label = kind === 'bank' ? 'BB' : kind === 'hospital' ? 'SOS' : kind === 'camp' ? 'C' : 'D';
  return L.divIcon({
    className: 'lifelink-custom-marker',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${color};color:#fff;font-size:10px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,0.3);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  center,
  zoom = 11,
  radiusKm,
  markers,
  heightClass = 'h-[420px]',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    map.setView(center, zoom);
    layer.clearLayers();

    if (radiusKm && radiusKm > 0) {
      L.circle(center, {
        radius: radiusKm * 1000,
        color: '#172554',
        fillColor: '#172554',
        fillOpacity: 0.05,
        weight: 1.5,
        dashArray: '4 4',
      }).addTo(layer);
    }

    markers.forEach((m) => {
      if (m.kind === 'donor') {
        // Privacy zone circle (~800m approximate area) instead of exact home pin
        L.circle([m.lat, m.lng], {
          radius: 800,
          color: '#16A34A',
          fillColor: '#16A34A',
          fillOpacity: 0.16,
          weight: 1.5,
        })
          .bindPopup(
            `<div style="min-width:170px;font-size:12px;">
              <strong style="color:#0f172a;">${m.title}</strong><br/>
              <span style="color:#475569;">${m.subtitle}</span><br/>
              <span style="color:#16a34a;font-size:11px;">Approximate donor zone (privacy protected)</span>
            </div>`
          )
          .addTo(layer);
      } else {
        const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}`;
        const marker = L.marker([m.lat, m.lng], { icon: createPinIcon(m.kind) });
        marker.bindPopup(
          `<div style="min-width:190px;font-size:12px;line-height:1.45;">
            <strong style="color:#0f172a;display:block;margin-bottom:2px;">${m.title}</strong>
            <div style="color:#475569;margin-bottom:4px;">${m.subtitle}</div>
            ${m.detail ? `<div style="color:#0f172a;font-weight:600;margin-bottom:6px;">${m.detail}</div>` : ''}
            <a href="${navUrl}" target="_blank" rel="noopener noreferrer" style="color:#c62828;font-weight:600;text-decoration:underline;">Open Navigation &rarr;</a>
          </div>`
        );
        marker.addTo(layer);
      }
    });
  }, [center, zoom, radiusKm, markers]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-xl border border-slate-200 bg-slate-100 overflow-hidden`}
      aria-label="Interactive regional blood bank and donor map"
    />
  );
};
