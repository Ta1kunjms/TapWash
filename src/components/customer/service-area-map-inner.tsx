"use client";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import { useRouter } from "next/navigation";

type ServiceMapShop = {
  id: string;
  shop_name: string;
  lat: number;
  lng: number;
};

type Props = {
  shops: ServiceMapShop[];
  userLocation?: { lat: number; lng: number };
  heightClassName?: string;
};

function FitBounds({ shops, userLocation }: Props) {
  const map = useMap();

  useEffect(() => {
    const points: Array<[number, number]> = shops.map((shop) => [shop.lat, shop.lng]);
    if (userLocation) {
      points.push([userLocation.lat, userLocation.lng]);
    }

    if (points.length === 0) {
      return;
    }

    map.fitBounds(points, {
      padding: [24, 24],
      maxZoom: 15,
      animate: false,
    });
  }, [map, shops, userLocation]);

  return null;
}

export function ServiceAreaMapInner({ shops, userLocation, heightClassName = "h-44" }: Props) {
  const router = useRouter();

  const shopMarkerIcon = useMemo(
    () =>
      L.icon({
        iconUrl: "/tapwash-logo.png",
        iconSize: [30, 30],
        iconAnchor: [15, 30],
        popupAnchor: [0, -24],
      }),
    [],
  );

  const userLocationMarkerIcon = useMemo(
    () =>
      L.icon({
        iconUrl: "/pingu/Location%20Tag.png",
        iconSize: [34, 34],
        iconAnchor: [17, 34],
        popupAnchor: [0, -28],
      }),
    [],
  );

  const center = useMemo<[number, number]>(() => {
    if (userLocation) {
      return [userLocation.lat, userLocation.lng];
    }

    if (shops.length > 0) {
      return [shops[0].lat, shops[0].lng];
    }

    return [6.0688, 125.1325];
  }, [shops, userLocation]);

  return (
    <div className={`${heightClassName} w-full overflow-hidden rounded-xl border border-ink-200`}>
      <MapContainer
        center={center}
        zoom={13}
        scrollWheelZoom={false}
        dragging={true}
        touchZoom={true}
        doubleClickZoom={false}
        boxZoom={false}
        keyboard={false}
        zoomControl={false}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

        <FitBounds shops={shops} userLocation={userLocation} />

        {shops.map((shop) => (
          <Marker
            key={shop.id}
            position={[shop.lat, shop.lng]}
            icon={shopMarkerIcon}
            eventHandlers={{
              click: () => router.push(`/customer/shops/${shop.id}`),
            }}
          />
        ))}

        {userLocation ? <Marker position={[userLocation.lat, userLocation.lng]} icon={userLocationMarkerIcon} /> : null}
      </MapContainer>
    </div>
  );
}
