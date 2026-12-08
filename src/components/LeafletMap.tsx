import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { DonorRecord, HospitalRecord } from '../types';

interface LeafletMapProps {
  donors: DonorRecord[];
  hospitals: HospitalRecord[];
  heightClass?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function LeafletMap({ donors, hospitals, heightClass = 'h-[480px]' }: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [12.9716, 77.5946],
      zoom: 11,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const coords: Array<[number, number]> = [];

    hospitals.forEach((h) => {
      coords.push([h.latitude, h.longitude]);
      const icon = L.divIcon({
        className: 'lifelink-pin',
        html: `<div style="background:#172554;color:#ffffff;border:2px solid #ffffff;border-radius:8px;padding:3px 7px;font-size:11px;font-weight:700;box-shadow:0 2px 6px rgba(15,23,42,0.28);white-space:nowrap;">Bank · ${escapeHtml(String(h.totalUnits ?? 0))}u</div>`,
        iconSize: [78, 26],
        iconAnchor: [39, 13],
      });
      L.marker([h.latitude, h.longitude], { icon })
        .bindPopup(
          `<div style="min-width:200px;font-family:DM Sans,sans-serif;">
            <div style="font-weight:700;color:#172554;font-size:13px;">${escapeHtml(h.name)}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px;">${escapeHtml(h.address)}</div>
            <div style="font-size:11px;color:#0f172a;margin-top:6px;">
              <strong>Matching stock:</strong> ${escapeHtml(String(h.totalUnits ?? 0))} units · ${escapeHtml(h.isVerified ? 'Verified Bank' : 'Pending Review')}
            </div>
            <div style="font-size:11px;color:#172554;margin-top:3px;">${escapeHtml(h.phone)}</div>
          </div>`,
        )
        .addTo(group);
    });

    donors.forEach((d) => {
      coords.push([d.latitude, d.longitude]);
      const bgColor = d.isAvailable ? '#C62828' : '#64748B';
      const icon = L.divIcon({
        className: 'lifelink-pin',
        html: `<div style="background:${bgColor};color:#ffffff;border:2px solid #ffffff;border-radius:9999px;padding:3px 8px;font-size:11px;font-weight:700;font-family:JetBrains Mono,monospace;box-shadow:0 2px 6px rgba(15,23,42,0.28);white-space:nowrap;">${escapeHtml(d.bloodGroup)}</div>`,
        iconSize: [42, 24],
        iconAnchor: [21, 12],
      });

      const contactLine = d.contactRevealed
        ? `<div style="font-size:11px;color:#16A34A;font-weight:600;margin-top:5px;">${escapeHtml(d.fullName || '')} · ${escapeHtml(d.phone || '')}</div>`
        : `<div style="font-size:11px;color:#64748B;margin-top:5px;">Contact masked until SOS accepted</div>`;

      L.marker([d.latitude, d.longitude], { icon })
        .bindPopup(
          `<div style="min-width:190px;font-family:DM Sans,sans-serif;">
            <div style="font-weight:700;color:#0f172a;font-size:13px;">${escapeHtml(d.maskedHandle)} (${escapeHtml(d.bloodGroup)})</div>
            <div style="font-size:11px;color:#475569;margin-top:2px;">Approx. area: ${escapeHtml(d.area)}, ${escapeHtml(d.city)}</div>
            <div style="font-size:11px;color:#0f172a;margin-top:4px;">${d.isAvailable ? 'Available to donate' : 'Resting / Unavailable'}${d.rarePhenotype ? ' · ' + escapeHtml(d.rarePhenotype) : ''}</div>
            ${contactLine}
          </div>`,
        )
        .addTo(group);
    });

    if (coords.length > 0) {
      const bounds = L.latLngBounds(coords);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    }
  }, [donors, hospitals]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 text-xs text-slate-600">
        <span>OpenStreetMap · Approximate donor area shown until SOS acceptance</span>
        <div className="flex items-center gap-4">
          <span>
            <strong className="text-[#172554]">Navy:</strong> Blood Banks ({hospitals.length})
          </span>
          <span>
            <strong className="text-[#C62828]">Red:</strong> Available Donors ({donors.filter((d) => d.isAvailable).length})
          </span>
        </div>
      </div>
      <div ref={containerRef} className={`w-full ${heightClass}`} />
    </div>
  );
}
