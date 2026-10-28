// Weather of a run from Open-Meteo (free, no account). Only the city name, then its coordinates and the
// run's date and hour, are sent, and only when the user asks; nothing else leaves the phone.
import type { SQLiteDatabase } from 'expo-sqlite';

import { getSetting, setSetting } from './settings';
import type { Weather } from './types';
import { t as tr } from '@/i18n';

type Place = { name: string; latitude: number; longitude: number };

// WMO weather codes, as Open-Meteo returns them
export function weatherFromCode(code: number, windKmh: number): Weather[] {
  const w: Weather[] = [];
  if (code <= 1) w.push('sun');
  else if (code <= 3) w.push('clouds');
  else if (code === 45 || code === 48) w.push('fog');
  else if ((code >= 71 && code <= 77) || code === 85 || code === 86) w.push('snow');
  else w.push('rain'); // drizzle, rain, showers, thunderstorms
  if (windKmh >= 25) w.push('wind');
  return w;
}

async function getJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(tr('Service météo indisponible, réessaie plus tard.', 'Weather service unavailable, try again later.'));
  return res.json();
}

async function findPlace(db: SQLiteDatabase, city: string): Promise<Place> {
  const cached = await getSetting(db, 'weather_place');
  const place = cached ? (JSON.parse(cached) as Place & { query: string }) : null;
  if (place && place.query === city.toLowerCase()) return place;
  const data = await getJson(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=${encodeURIComponent(city)}`);
  const hit = data?.results?.[0];
  if (!hit) throw new Error(tr(`Ville introuvable : ${city}`, `City not found: ${city}`));
  const found = { name: hit.name as string, latitude: hit.latitude as number, longitude: hit.longitude as number };
  await setSetting(db, 'weather_place', JSON.stringify({ ...found, query: city.toLowerCase() }));
  return found;
}

export async function savedCity(db: SQLiteDatabase) {
  const cached = await getSetting(db, 'weather_place');
  return cached ? (JSON.parse(cached) as Place).name : '';
}

// date: YYYY-MM-DD (the last 3 months are available), hour: 0-23 local time at the place.
export async function runWeather(db: SQLiteDatabase, city: string, date: string, hour: number) {
  if (!city.trim()) throw new Error(tr('Indique ta ville.', 'Enter your city.'));
  const p = await findPlace(db, city.trim());
  const data = await getJson(
    `https://api.open-meteo.com/v1/forecast?latitude=${p.latitude.toFixed(2)}&longitude=${p.longitude.toFixed(2)}` +
      `&hourly=temperature_2m,weather_code,wind_speed_10m&start_date=${date}&end_date=${date}&timezone=auto`,
  );
  const i = Math.min(23, Math.max(0, Math.round(hour)));
  const temp = data?.hourly?.temperature_2m?.[i];
  const code = data?.hourly?.weather_code?.[i];
  if (temp == null || code == null) throw new Error(tr('Pas de météo pour ce jour-là.', 'No weather for that day.'));
  return { place: p.name, temp_c: Math.round(temp), weather: weatherFromCode(code, data.hourly.wind_speed_10m?.[i] ?? 0) };
}
