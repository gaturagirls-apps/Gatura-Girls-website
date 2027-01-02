import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  MapPin,
  CloudSun,
  Mountain,
  Wind,
  Droplets,
  Compass,
  Navigation,
  ExternalLink,
  RefreshCw,
  Sun,
  CloudRain,
  CloudDrizzle,
  CloudSnow,
  Cloud,
  CloudFog,
  CloudLightning,
  Moon,
  Sunrise,
  Sunset,
  Car,
  Bus,
  Umbrella
} from 'lucide-react';

const GATURA_SEARCH_TERM = 'Gatura';
const GATURA_COUNTRY_CODE = 'KE';

type GeocodedLocation = {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  timezone?: string;
  country?: string;
  country_code?: string;
  admin1?: string;
  admin2?: string;
  admin3?: string;
  admin4?: string;
  feature_code?: string;
  displayName: string;
};

interface GeocodingResponse {
  results?: Array<Omit<GeocodedLocation, 'displayName'>>;
}

const selectGaturaLocation = (results: GeocodingResponse['results']): GeocodedLocation => {
  const candidates = (results ?? []).filter((item) =>
    item.country_code?.toUpperCase() === GATURA_COUNTRY_CODE &&
    Number.isFinite(item.latitude) &&
    Number.isFinite(item.longitude)
  );

  if (candidates.length === 0) {
    throw new Error('Gatura could not be found in the Open-Meteo location search.');
  }

  // Prefer the actual Gatura populated place in Murang’a/Gatanga over similarly
  // named administrative areas or places in other countries.
  const rank = (item: NonNullable<GeocodingResponse['results']>[number]): number => {
    const name = item.name.trim().toLowerCase();
    const adminText = [item.admin1, item.admin2, item.admin3, item.admin4]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    let score = 0;

    if (name === 'gatura') score += 100;
    else if (name.startsWith('gatura')) score += 70;
    if (adminText.includes('murang')) score += 35;
    if (adminText.includes('gatanga')) score += 25;
    if (item.feature_code?.startsWith('PPL')) score += 20;
    return score;
  };

  const best = [...candidates].sort((a, b) => rank(b) - rank(a))[0];
  const adminAreas = [best.admin2, best.admin1]
    .filter((value): value is string => Boolean(value))
    .filter((value, index, values) => values.findIndex((other) => other.toLowerCase() === value.toLowerCase()) === index);
  const displayName = [best.name, ...adminAreas, best.country ?? 'Kenya'].join(', ');

  return { ...best, displayName };
};

const glassPanel =
  'bg-white/75 dark:bg-slate-800/60 backdrop-blur-2xl backdrop-saturate-150 border border-slate-200 dark:border-white/15 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.6),0_8px_24px_-6px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_8px_24px_-6px_rgba(0,0,0,0.45)]';

interface HourlyWeatherPoint {
  timeLabel: string;
  temp: number;
  precipProb?: number;
  weatherCode: number;
  isDay: boolean;
}

interface WeatherSnapshot {
  temperature: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  windDirection: string;
  windGusts?: number;
  cloudCover: number;
  precipitationProb?: number;
  recentPrecipitationMm?: number;
  precipitationIntervalMinutes?: number;
  tempHigh?: number;
  tempLow?: number;
  sunrise?: string;
  sunset?: string;
  condition: string;
  isDay: boolean;
  weatherCode: number;
  hourly: HourlyWeatherPoint[];
  updatedAt: string;
  altitudeMeters?: number;
  altitudeFeet?: number;
}

interface OpenMeteoResponse {
  current?: Record<string, unknown>;
  hourly?: Record<string, unknown>;
  daily?: Record<string, unknown>;
  elevation?: unknown;
}

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const degToCompass = (deg: number): string => {
  const normalized = ((deg % 360) + 360) % 360;
  return COMPASS_POINTS[Math.round(normalized / 45) % 8];
};

const WEATHER_DESCRIPTIONS: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Light freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Light freezing rain',
  67: 'Heavy freezing rain',
  71: 'Slight snowfall',
  73: 'Moderate snowfall',
  75: 'Heavy snowfall',
  77: 'Snow grains',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  85: 'Slight snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail',
};

const describeWeatherCode = (code: number): string =>
  WEATHER_DESCRIPTIONS[code] ?? 'Conditions unavailable';

const isSnowCode = (code: number): boolean => [71, 73, 75, 77, 85, 86].includes(code);
const isDrizzleCode = (code: number): boolean => [51, 53, 55, 56, 57].includes(code);
const isRainCode = (code: number): boolean =>
  [61, 63, 65, 66, 67, 80, 81, 82].includes(code);

const getGaturaHour = (): number => {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi',
      hour: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    return Number(parts.find((part) => part.type === 'hour')?.value ?? 12);
  } catch {
    return 12;
  }
};

const getGaturaClock = (): string => {
  try {
    return new Intl.DateTimeFormat('en-KE', {
      timeZone: 'Africa/Nairobi',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date());
  } catch {
    return '';
  }
};

const formatIsoClock = (iso?: string): string => {
  if (!iso || !iso.includes('T')) return '';
  const hhmm = iso.split('T')[1]?.slice(0, 5);
  if (!hhmm) return '';
  const [hourString, minuteString] = hhmm.split(':');
  const hour = Number(hourString);
  if (!Number.isFinite(hour)) return '';
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${hour12}:${minuteString} ${suffix}`;
};

const shortHourLabel = (iso: string): string => formatIsoClock(iso).replace(':00 ', ' ');

const formatHourRange = (startIso: string, endIso: string): string => {
  const start = shortHourLabel(startIso);
  const end = shortHourLabel(endIso);
  const startPeriod = start.slice(-2);
  const endPeriod = end.slice(-2);
  return startPeriod === endPeriod
    ? `${start.replace(/ (AM|PM)$/, '')}–${end}`
    : `${start}–${end}`;
};

const isDayAtIsoTime = (iso: string, sunrise?: string, sunset?: string): boolean => {
  const time = iso.slice(11, 16);
  const sunriseTime = sunrise?.slice(11, 16);
  const sunsetTime = sunset?.slice(11, 16);
  if (time && sunriseTime && sunsetTime) {
    return time >= sunriseTime && time < sunsetTime;
  }
  const hour = Number(iso.slice(11, 13));
  return Number.isFinite(hour) ? hour >= 6 && hour < 18 : true;
};

const getWeatherIcon = (code: number, isDay: boolean) => {
  if (code >= 95) return CloudLightning;
  if (isSnowCode(code)) return CloudSnow;
  if (isDrizzleCode(code)) return CloudDrizzle;
  if (isRainCode(code)) return CloudRain;
  if (code === 45 || code === 48) return CloudFog;
  if (code === 3) return Cloud;
  if (code === 0) return isDay ? Sun : Moon;
  if (code === 1 || code === 2) return isDay ? CloudSun : Cloud;
  return Cloud;
};

const renderMiniIcon = (code: number, isDay = true) => {
  const WeatherIcon = getWeatherIcon(code, isDay);
  const iconColor = code >= 95
    ? 'text-amber-200'
    : isSnowCode(code)
      ? 'text-cyan-100'
      : isDrizzleCode(code) || isRainCode(code)
        ? 'text-sky-200'
        : code === 0
          ? 'text-amber-200'
          : 'text-slate-100';
  return <WeatherIcon className={`w-4 h-4 ${iconColor}`} />;
};

const readNumber = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

const readString = (value: unknown): string | undefined =>
  typeof value === 'string' && value.length > 0 ? value : undefined;

const readArrayValue = (
  source: Record<string, unknown> | undefined,
  key: string,
  index: number
): unknown => {
  const value = source?.[key];
  return Array.isArray(value) ? value[index] : undefined;
};

const RAIN_DROPS = [
  { left: '6%', delay: '0.1s', dur: '1.9s', h: 22, w: 2 },
  { left: '13%', delay: '0.8s', dur: '2.4s', h: 32, w: 2.5 },
  { left: '21%', delay: '0.35s', dur: '2.1s', h: 18, w: 1.5 },
  { left: '29%', delay: '1.2s', dur: '2.6s', h: 36, w: 2.5 },
  { left: '38%', delay: '0.55s', dur: '2.0s', h: 24, w: 2 },
  { left: '47%', delay: '1.5s', dur: '2.7s', h: 30, w: 2 },
  { left: '56%', delay: '0.25s', dur: '1.85s', h: 20, w: 1.5 },
  { left: '64%', delay: '0.95s', dur: '2.5s', h: 38, w: 2.5 },
  { left: '72%', delay: '1.7s', dur: '2.2s', h: 26, w: 2 },
  { left: '80%', delay: '0.4s', dur: '1.95s', h: 22, w: 1.5 },
  { left: '87%', delay: '1.15s', dur: '2.45s', h: 34, w: 2.5 },
  { left: '94%', delay: '1.9s', dur: '2.15s', h: 20, w: 1.5 },
];

const STARS = [
  { top: '12%', left: '14%', size: 2, delay: '0.2s' },
  { top: '22%', left: '31%', size: 1.5, delay: '1.1s' },
  { top: '9%', left: '48%', size: 2, delay: '0.6s' },
  { top: '28%', left: '62%', size: 1.5, delay: '1.8s' },
  { top: '16%', left: '76%', size: 2.5, delay: '0.4s' },
  { top: '34%', left: '20%', size: 1.5, delay: '2.2s' },
  { top: '26%', left: '88%', size: 1.5, delay: '1.4s' },
  { top: '8%', left: '68%', size: 1.5, delay: '2.6s' },
  { top: '38%', left: '44%', size: 1.5, delay: '0.9s' },
];

export const WeatherLocation: React.FC = () => {
  // No synthetic/default readings: values appear only after the API returns valid data.
  const [location, setLocation] = useState<GeocodedLocation | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [clock, setClock] = useState(() => getGaturaClock());
  const requestRef = useRef<AbortController | null>(null);
  const locationRequestRef = useRef<AbortController | null>(null);

  const LOCATION_CACHE_KEY = 'st_teresa_gatura_location_v1';
  const WEATHER_CACHE_KEY = 'st_teresa_gatura_weather_v1';
  const LOCATION_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
  const WEATHER_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

  const readCache = <T,>(key: string, ttlMs: number): T | null => {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { savedAt?: number; data?: T };
      if (!parsed?.savedAt || parsed.data === undefined) return null;
      if (Date.now() - parsed.savedAt > ttlMs) return null;
      return parsed.data;
    } catch {
      return null;
    }
  };

  const writeCache = <T,>(key: string, data: T): void => {
    try {
      window.localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  };

  // Resolve the place name first. The returned coordinates are then reused by
  // the forecast and map, rather than maintaining a manually entered pin.
  const resolveGaturaLocation = useCallback(async (force = false) => {
    if (!force) {
      const cached = readCache<GeocodedLocation>(LOCATION_CACHE_KEY, LOCATION_CACHE_TTL_MS);
      if (cached) {
        setLocation(cached);
        setLocationError(null);
        setLoadingLocation(false);
        return;
      }
    }

    locationRequestRef.current?.abort();
    const controller = new AbortController();
    locationRequestRef.current = controller;
    setLoadingLocation(true);

    try {
      const params = new URLSearchParams({
        name: GATURA_SEARCH_TERM,
        count: '20',
        language: 'en',
        countryCode: GATURA_COUNTRY_CODE,
      });
      const response = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?${params.toString()}`,
        { signal: controller.signal }
      );
      if (!response.ok) throw new Error(`Location search returned HTTP ${response.status}`);

      const data = (await response.json()) as GeocodingResponse;
      const match = selectGaturaLocation(data.results);
      if (controller.signal.aborted || locationRequestRef.current !== controller) return;

      writeCache(LOCATION_CACHE_KEY, match);
      setLocation(match);
      setLocationError(null);
    } catch (error) {
      if (controller.signal.aborted || locationRequestRef.current !== controller) return;
      setLocationError(
        error instanceof Error && error.message.includes('HTTP')
          ? error.message
          : 'Gatura could not be found. Please check the connection and try again.'
      );
      setLoadingWeather(false);
    } finally {
      if (locationRequestRef.current === controller) {
        locationRequestRef.current = null;
        setLoadingLocation(false);
      }
    }
  }, []);

  useEffect(() => {
    void resolveGaturaLocation();
    return () => {
      locationRequestRef.current?.abort();
      locationRequestRef.current = null;
    };
  }, [resolveGaturaLocation]);

  const fetchGaturaWeather = useCallback(async (force = false) => {
    if (!location) return;
    if (!force) {
      const cached = readCache<WeatherSnapshot>(WEATHER_CACHE_KEY, WEATHER_CACHE_TTL_MS);
      if (cached) {
        setWeather(cached);
        setWeatherError(null);
        setLoadingWeather(false);
        return;
      }
    }

    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoadingWeather(true);

    try {
      const params = new URLSearchParams({
        latitude: String(location.latitude),
        longitude: String(location.longitude),
        timezone: location.timezone || 'Africa/Nairobi',
        forecast_days: '2',
        temperature_unit: 'celsius',
        wind_speed_unit: 'kmh',
        precipitation_unit: 'mm',
        current: [
          'temperature_2m',
          'apparent_temperature',
          'relative_humidity_2m',
          'weather_code',
          'wind_speed_10m',
          'wind_direction_10m',
          'wind_gusts_10m',
          'cloud_cover',
          'is_day',
          'precipitation',
        ].join(','),
        hourly: [
          'temperature_2m',
          'weather_code',
          'precipitation_probability',
          'is_day',
        ].join(','),
        daily: 'temperature_2m_max,temperature_2m_min,sunrise,sunset',
      });

      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`Weather service returned HTTP ${response.status}`);
      }

      const data = (await response.json()) as OpenMeteoResponse;
      const current = data.current;
      if (!current) throw new Error('The weather response did not include current conditions.');

      const temperature = readNumber(current.temperature_2m);
      const feelsLike = readNumber(current.apparent_temperature);
      const humidity = readNumber(current.relative_humidity_2m);
      const windSpeed = readNumber(current.wind_speed_10m);
      const windDirectionDegrees = readNumber(current.wind_direction_10m);
      const cloudCover = readNumber(current.cloud_cover);
      const weatherCode = readNumber(current.weather_code);
      const currentTime = readString(current.time);

      // Do not quietly substitute sample values when a required reading is absent.
      if (
        temperature === undefined ||
        feelsLike === undefined ||
        humidity === undefined ||
        windSpeed === undefined ||
        windDirectionDegrees === undefined ||
        cloudCover === undefined ||
        weatherCode === undefined ||
        currentTime === undefined
      ) {
        throw new Error('The weather service returned incomplete current conditions.');
      }

      const dailySunrise = readString(readArrayValue(data.daily, 'sunrise', 0));
      const dailySunset = readString(readArrayValue(data.daily, 'sunset', 0));
      const dailyHigh = readNumber(readArrayValue(data.daily, 'temperature_2m_max', 0));
      const dailyLow = readNumber(readArrayValue(data.daily, 'temperature_2m_min', 0));

      const hourlyTimesRaw = data.hourly?.time;
      const hourlyTimes = Array.isArray(hourlyTimesRaw)
        ? hourlyTimesRaw.filter((value): value is string => typeof value === 'string')
        : [];

      // Current model time can be at :00, :15, :30 or :45. Match its hour,
      // then start with the next hour rather than showing a completed/past hour.
      const currentHourPrefix = currentTime.slice(0, 13);
      const matchedCurrentHour = hourlyTimes.findIndex((time) => time.slice(0, 13) === currentHourPrefix);
      const nextHourIndex = matchedCurrentHour >= 0
        ? matchedCurrentHour + 1
        : hourlyTimes.findIndex((time) => time > currentTime);

      const upcomingHourly: HourlyWeatherPoint[] = [];
      if (nextHourIndex >= 0) {
        for (let index = nextHourIndex; index < Math.min(nextHourIndex + 4, hourlyTimes.length); index += 1) {
          const time = hourlyTimes[index];
          const temp = readNumber(readArrayValue(data.hourly, 'temperature_2m', index));
          const code = readNumber(readArrayValue(data.hourly, 'weather_code', index));
          if (!time || temp === undefined || code === undefined) continue;

          const precipProb = readNumber(
            readArrayValue(data.hourly, 'precipitation_probability', index)
          );
          const hourlyIsDay = readNumber(readArrayValue(data.hourly, 'is_day', index));

          upcomingHourly.push({
            timeLabel: index > 0 ? formatHourRange(hourlyTimes[index - 1], time) : shortHourLabel(time),
            temp,
            precipProb,
            weatherCode: code,
            isDay: hourlyIsDay === undefined
              ? isDayAtIsoTime(time, dailySunrise, dailySunset)
              : hourlyIsDay === 1,
          });
        }
      }

      // Open-Meteo's hourly precipitation probability describes the preceding hour.
      // The first upcoming hourly timestamp therefore represents the current clock-hour window.
      const nextHourPrecipProbability = upcomingHourly[0]?.precipProb;
      const currentIsDay = readNumber(current.is_day);
      const elevation = readNumber(data.elevation);
      const currentPrecipitation = readNumber(current.precipitation);
      const precipitationIntervalSeconds = readNumber(current.interval);

      const snapshot: WeatherSnapshot = {
        temperature,
        feelsLike,
        humidity,
        windSpeed,
        windDirection: degToCompass(windDirectionDegrees),
        windGusts: readNumber(current.wind_gusts_10m),
        cloudCover,
        precipitationProb: nextHourPrecipProbability,
        recentPrecipitationMm: currentPrecipitation,
        precipitationIntervalMinutes: precipitationIntervalSeconds
          ? Math.round(precipitationIntervalSeconds / 60)
          : undefined,
        tempHigh: dailyHigh,
        tempLow: dailyLow,
        sunrise: formatIsoClock(dailySunrise),
        sunset: formatIsoClock(dailySunset),
        condition: describeWeatherCode(weatherCode),
        isDay: currentIsDay === undefined
          ? isDayAtIsoTime(currentTime, dailySunrise, dailySunset)
          : currentIsDay === 1,
        weatherCode,
        hourly: upcomingHourly,
        updatedAt: formatIsoClock(currentTime),
        altitudeMeters: elevation,
        altitudeFeet: elevation === undefined ? undefined : elevation * 3.28084,
      };

      if (controller.signal.aborted || requestRef.current !== controller) return;
      writeCache(WEATHER_CACHE_KEY, snapshot);
      setWeather(snapshot);
      setWeatherError(null);
    } catch (error) {
      if (controller.signal.aborted || requestRef.current !== controller) return;
      setWeatherError(
        error instanceof Error && error.message.includes('HTTP')
          ? error.message
          : 'Weather data could not be refreshed. Check the connection and try again.'
      );
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoadingWeather(false);
      }
    }
  }, [location]);

  useEffect(() => {
    if (!location) return;

    void fetchGaturaWeather();
    // Refresh the forecast for the resolved Gatura location every 15 minutes.
    const weatherTimer = window.setInterval(() => void fetchGaturaWeather(), 15 * 60 * 1000);
    return () => {
      window.clearInterval(weatherTimer);
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, [fetchGaturaWeather, location]);

  useEffect(() => {
    const clockTimer = window.setInterval(() => setClock(getGaturaClock()), 30 * 1000);
    return () => window.clearInterval(clockTimer);
  }, []);

  const scene = useMemo(() => {
    const code = weather?.weatherCode;
    const isNight = weather ? !weather.isDay : false;
    const isStorm = code !== undefined && code >= 95;
    const isSnowing = code !== undefined && isSnowCode(code);
    const isRaining = code !== undefined && (isDrizzleCode(code) || isRainCode(code));
    const isHeavyRain = code === 65 || code === 67 || code === 82 || isStorm;
    // Mist is shown for explicit fog codes, not inferred from humidity alone.
    const isMisty = code === 45 || code === 48;
    const isOvercast = code === 3;
    const hour = getGaturaHour();
    const isGoldenHour = Boolean(weather && !isNight && !isRaining && !isStorm && !isSnowing && (hour <= 7 || hour >= 17));
    const isSunny = Boolean(
      weather && !isNight && !isRaining && !isStorm && !isSnowing && !isMisty && (code === 0 || code === 1)
    );

    let skyGradient = 'linear-gradient(165deg, #334155 0%, #64748b 52%, #94a3b8 100%)';
    let ridgeFar = '#475569';
    let ridgeMid = '#334155';
    let ridgeNear = '#1e293b';

    if (isNight) {
      skyGradient = 'linear-gradient(170deg, #0b132b 0%, #162447 52%, #243b55 100%)';
      ridgeFar = '#16243a';
      ridgeMid = '#101f24';
      ridgeNear = '#081214';
    } else if (isStorm) {
      skyGradient = 'linear-gradient(170deg, #1f2937 0%, #334155 48%, #475569 100%)';
      ridgeFar = '#263342';
      ridgeMid = '#1b2b2c';
      ridgeNear = '#0d1917';
    } else if (isRaining || isSnowing) {
      skyGradient = 'linear-gradient(170deg, #2b4157 0%, #456173 50%, #6d8594 100%)';
      ridgeFar = '#2d454f';
      ridgeMid = '#1f3936';
      ridgeNear = '#0f221d';
    } else if (isMisty) {
      skyGradient = 'linear-gradient(170deg, #4b616e 0%, #7a9099 52%, #b0c1c6 100%)';
      ridgeFar = '#536c70';
      ridgeMid = '#36504d';
      ridgeNear = '#193029';
    } else if (isGoldenHour) {
      skyGradient = 'linear-gradient(165deg, #2e4b73 0%, #8e5f66 48%, #d99b52 100%)';
      ridgeFar = '#42384b';
      ridgeMid = '#22332e';
      ridgeNear = '#0f221a';
    } else if (isOvercast) {
      skyGradient = 'linear-gradient(170deg, #3c5468 0%, #607a8a 52%, #8fa3ad 100%)';
      ridgeFar = '#3e545c';
      ridgeMid = '#26423b';
      ridgeNear = '#122921';
    } else if (isSunny) {
      skyGradient = 'linear-gradient(162deg, #1864ab 0%, #339af0 48%, #91c9ec 100%)';
      ridgeFar = '#235969';
      ridgeMid = '#184a3c';
      ridgeNear = '#0d2e22';
    }

    return {
      isNight,
      isStorm,
      isRaining,
      isHeavyRain,
      isMisty,
      isSnowing,
      isSunny,
      isGoldenHour,
      skyGradient,
      ridgeFar,
      ridgeMid,
      ridgeNear,
      cloudOpacity: weather
        ? Math.min(0.82, Math.max(0.12, weather.cloudCover / 100))
        : 0.2,
    };
  }, [weather]);

  const MainIcon = weather
    ? getWeatherIcon(weather.weatherCode, weather.isDay)
    : CloudSun;

  return (
    <section id="location" className="surface-alt py-24 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
          <div className="eyebrow">
            <MapPin className="w-4 h-4" />
            <span>Campus Location &amp; Local Weather</span>
          </div>
          <h2 className="section-title">
            Find Us in the Foothills of <em>Aberdare</em>
          </h2>
          <span className="section-rule" aria-hidden="true" />
          <p className="text-slate-600 dark:text-slate-300 text-base sm:text-lg font-light">
            Located in Gatura, Murang&apos;a County. View the campus location, travel directions and a forecast for the surrounding area. Weather values are model estimates for the Gatura location returned by the place-name search, not readings from an on-campus weather station.
          </p>
        </div>

        {/* Location & Map Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Column: Local Forecast, Elevation & Directions */}
          <div className="lg:col-span-5 space-y-5 flex flex-col justify-between">
            {/* Local Weather Forecast */}
            <div className="relative rounded-3xl p-[6px] bg-gradient-to-b from-slate-200 via-slate-300/80 to-slate-400/70 dark:from-slate-700 dark:via-slate-800 dark:to-slate-900 shadow-[0_24px_48px_-16px_rgba(15,23,42,0.28)] dark:shadow-[0_24px_48px_-16px_rgba(0,0,0,0.65)]">
              <div
                className="relative rounded-[19px] overflow-hidden text-white p-5 sm:p-6 min-h-[340px] flex flex-col justify-between"
                style={{ background: scene.skyGradient }}
              >
                {/* Stars at Night */}
                {scene.isNight && (
                  <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
                    {STARS.map((star, idx) => (
                      <span
                        key={idx}
                        className="absolute rounded-full bg-white animate-twinkle"
                        style={{
                          top: star.top,
                          left: star.left,
                          width: `${star.size}px`,
                          height: `${star.size}px`,
                          animationDelay: star.delay,
                        }}
                      />
                    ))}
                  </div>
                )}

                {/* Celestial Body: Sun Corona or Soft Crescent Moon */}
                {!scene.isNight && !scene.isRaining && !scene.isStorm && (
                  <div
                    className={`absolute -top-14 -right-12 w-56 h-56 rounded-full pointer-events-none ${
                      scene.isGoldenHour ? 'bg-amber-300/45' : 'bg-amber-100/40'
                    } blur-3xl animate-pulse-glow`}
                    aria-hidden="true"
                  />
                )}
                {scene.isNight && (
                  <div
                    className="absolute top-6 right-7 w-12 h-12 rounded-full pointer-events-none shadow-[0_0_32px_rgba(224,242,254,0.65)]"
                    style={{
                      background:
                        'radial-gradient(circle at 35% 35%, #ffffff 0%, #e0f2fe 58%, #bae6fd 100%)',
                    }}
                    aria-hidden="true"
                  >
                    <div
                      className="absolute -top-1 -right-1 w-9 h-9 rounded-full"
                      style={{ background: 'rgba(15, 29, 60, 0.72)' }}
                    />
                  </div>
                )}

                {/* Drifting Atmospheric Cloud Layer */}
                <div
                  className="absolute inset-x-0 top-0 h-44 pointer-events-none overflow-hidden transition-opacity duration-1000"
                  style={{ opacity: scene.cloudOpacity }}
                  aria-hidden="true"
                >
                  <div className="absolute top-4 -left-16 w-72 h-20 rounded-full bg-white/30 blur-2xl animate-float-cloud" />
                  <div
                    className="absolute top-12 right-[-4rem] w-80 h-24 rounded-full bg-white/25 blur-3xl animate-float-cloud"
                    style={{ animationDelay: '-9s' }}
                  />
                </div>

                {/* Distant Aberdare Ridge Silhouettes seen through the glass */}
                <svg
                  viewBox="0 0 600 180"
                  preserveAspectRatio="none"
                  className="absolute bottom-0 inset-x-0 w-full h-40 pointer-events-none"
                  aria-hidden="true"
                >
                  <path
                    d="M0 112 L58 84 L126 102 L205 56 L278 90 L352 64 L424 96 L502 52 L564 82 L600 72 L600 180 L0 180 Z"
                    fill={scene.ridgeFar}
                    opacity="0.65"
                  />
                  <path
                    d="M0 132 Q95 96 196 118 T398 112 T600 124 L600 180 L0 180 Z"
                    fill={scene.ridgeMid}
                    opacity="0.82"
                  />
                  <path
                    d="M0 154 Q140 136 280 148 T600 144 L600 180 L0 180 Z"
                    fill={scene.ridgeNear}
                    opacity="0.92"
                  />
                </svg>

                {/* Rolling Mountain Mist (when foggy/high humidity) */}
                {scene.isMisty && (
                  <div
                    className="absolute bottom-8 inset-x-[-20%] h-24 bg-gradient-to-r from-transparent via-white/30 to-transparent blur-2xl pointer-events-none animate-weather-mist"
                    aria-hidden="true"
                  />
                )}

                {/* Subtle Thunderstorm Flash */}
                {scene.isStorm && (
                  <div
                    className="absolute inset-0 bg-sky-100 pointer-events-none animate-weather-flash"
                    aria-hidden="true"
                  />
                )}

                {/* Real Raindrops & Refraction Trails on Glass Pane */}
                {(scene.isRaining || scene.isStorm) && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
                    {RAIN_DROPS.slice(0, scene.isHeavyRain ? RAIN_DROPS.length : 8).map((drop, i) => (
                      <span
                        key={i}
                        className="absolute -top-8 rounded-full animate-raindrop"
                        style={{
                          left: drop.left,
                          width: `${drop.w}px`,
                          height: `${drop.h}px`,
                          animationDelay: drop.delay,
                          animationDuration: scene.isHeavyRain ? '1.35s' : drop.dur,
                          background:
                            'linear-gradient(180deg, rgba(255,255,255,0.05) 0%, rgba(224,242,254,0.85) 85%, rgba(255,255,255,0.95) 100%)',
                          boxShadow: '0 2px 4px rgba(15,23,42,0.28)',
                        }}
                      />
                    ))}
                  </div>
                )}

                {/* Subtle Glass Pane Specular Reflection & Inner Rim */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(125deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.04) 28%, transparent 45%, transparent 78%, rgba(255,255,255,0.08) 100%)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45), inset 0 0 0 1px rgba(255,255,255,0.18)',
                  }}
                  aria-hidden="true"
                />

                {/* Top Readability Scrim */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(8,18,24,0.26) 0%, rgba(8,18,24,0.06) 42%, rgba(7,18,14,0.72) 100%)',
                  }}
                  aria-hidden="true"
                />

                {/* Content Layer */}
                <div className="relative z-10 flex flex-col justify-between gap-6 h-full">
                  {/* Window Top Bar */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/80">
                        {weather ? 'Current Model Estimate' : loadingLocation ? 'Searching for Gatura' : 'Local Weather Forecast'}
                        {clock ? ` · ${clock} EAT` : ''}
                      </p>
                      <h3 className="text-base sm:text-lg font-bold tracking-tight text-white drop-shadow-sm">
                        {location?.displayName ?? 'Gatura, Kenya'}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (location) void fetchGaturaWeather(true);
                        else void resolveGaturaLocation(true);
                      }}
                      disabled={loadingWeather || loadingLocation}
                      aria-label={location ? 'Refresh weather forecast' : 'Search for Gatura again'}
                      title={location ? 'Refresh weather forecast' : 'Search for Gatura again'}
                      className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 flex items-center justify-center text-white transition-colors shrink-0"
                    >
                      <RefreshCw className={`w-4 h-4 ${loadingWeather ? 'animate-spin' : ''}`} />
                    </button>
                  </div>

                  {/* Hero Temperature Reading */}
                  <div className="flex items-end justify-between gap-4 py-1">
                    <div>
                      <div className="flex items-center gap-3">
                        <MainIcon className="w-10 h-10 text-amber-100 drop-shadow shrink-0" />
                        <span className="text-5xl sm:text-6xl font-bold tracking-tight tabular-nums leading-none drop-shadow-sm">
                          {weather ? `${Math.round(weather.temperature)}°` : '—°'}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-medium text-white/95 flex flex-wrap items-center gap-x-2">
                        <span>{weather?.condition ?? (loadingLocation ? 'Finding Gatura…' : locationError ? 'Location unavailable' : loadingWeather ? 'Loading forecast…' : 'Forecast unavailable')}</span>
                        {weather?.feelsLike !== undefined && (
                          <>
                            <span aria-hidden="true" className="text-white/55">·</span>
                            <span className="text-white/80 tabular-nums">Feels like {Math.round(weather.feelsLike)}°</span>
                          </>
                        )}
                      </p>
                    </div>

                    {(weather?.tempHigh !== undefined && weather?.tempLow !== undefined) && (
                      <div className="text-right text-xs text-white/85 tabular-nums shrink-0 pb-1">
                        <p className="font-semibold">H: {Math.round(weather.tempHigh)}° &nbsp; L: {Math.round(weather.tempLow)}°</p>
                        {weather?.sunrise && weather?.sunset && (
                          <p className="mt-1 flex items-center justify-end gap-2 text-[11px] text-white/75">
                            <span className="inline-flex items-center gap-1">
                              <Sunrise className="w-3 h-3" /> {weather.sunrise}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Sunset className="w-3 h-3" /> {weather.sunset}
                            </span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Bottom Frosted Telemetry Band & Next 4 Hours */}
                  <div className="space-y-3 pt-3 border-t border-white/20">
                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div>
                        <Droplets className="w-3.5 h-3.5 mx-auto text-sky-200 mb-0.5" />
                        <p className="text-[10px] text-white/70">Humidity</p>
                        <p className="text-xs font-semibold tabular-nums">{weather ? `${Math.round(weather.humidity)}%` : '—'}</p>
                      </div>
                      <div>
                        <Wind className="w-3.5 h-3.5 mx-auto text-emerald-200 mb-0.5" />
                        <p className="text-[10px] text-white/70">Wind</p>
                        <p className="text-xs font-semibold tabular-nums">
                          {weather ? `${Math.round(weather.windSpeed)} km/h ${weather.windDirection}` : '—'}
                          {weather?.windGusts !== undefined && (
                            <span className="block text-[9px] font-normal text-white/70">Gusts {Math.round(weather.windGusts)} km/h</span>
                          )}
                        </p>
                      </div>
                      <div>
                        <Cloud className="w-3.5 h-3.5 mx-auto text-slate-200 mb-0.5" />
                        <p className="text-[10px] text-white/70">Clouds</p>
                        <p className="text-xs font-semibold tabular-nums">{weather ? `${Math.round(weather.cloudCover)}%` : '—'}</p>
                      </div>
                      <div>
                        <Umbrella className="w-3.5 h-3.5 mx-auto text-amber-200 mb-0.5" />
                        <p className="text-[10px] text-white/70">Rain this hour</p>
                        <p className="text-xs font-semibold tabular-nums">{weather?.precipitationProb !== undefined ? `${Math.round(weather.precipitationProb)}%` : '—'}</p>
                      </div>
                    </div>

                    {weather?.hourly && weather.hourly.length > 0 && (
                      <div className="grid grid-cols-4 gap-2 pt-2.5 border-t border-white/15 text-center">
                        {weather.hourly.map((pt) => (
                          <div key={pt.timeLabel} className="flex flex-col items-center gap-0.5">
                            <span className="text-[10px] text-white/70 tabular-nums">{pt.timeLabel}</span>
                            {renderMiniIcon(pt.weatherCode, pt.isDay)}
                            <span className="text-xs font-semibold tabular-nums">{Math.round(pt.temp)}°</span>
                            <span className="text-[9px] text-white/65 tabular-nums">{pt.precipProb !== undefined ? `${Math.round(pt.precipProb)}% rain` : '—'}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {weather?.recentPrecipitationMm !== undefined && weather.precipitationIntervalMinutes !== undefined && (
                      <p className="text-[10px] text-white/70 text-center">
                        {weather.recentPrecipitationMm.toFixed(1)} mm precipitation in the previous {weather.precipitationIntervalMinutes} min
                      </p>
                    )}

                    {weather && (
                      <p className="text-[10px] text-white/70 text-center">
                        Model time: {weather.updatedAt || 'not supplied'} EAT
                      </p>
                    )}

                    {locationError && !location && (
                      <p role="status" className="text-[11px] text-amber-100 text-center">
                        {locationError}
                      </p>
                    )}

                    {weatherError && (
                      <p role="status" className="text-[11px] text-amber-100 text-center">
                        {weather
                          ? `Could not refresh. Showing the previous forecast (model time ${weather.updatedAt} EAT).`
                          : weatherError}
                      </p>
                    )}

                    {!weather && !loadingWeather && !weatherError && (
                      <p className="text-[11px] text-white/75 text-center">
                        No forecast data is available. Tap refresh to try again.
                      </p>
                    )}

                    <p className="text-[10px] text-white/65 text-center">
                      Model-based forecast, not an on-site observation ·{' '}
                      <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white">Weather data by Open-Meteo</a>
                      {' '}·{' '}
                      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white">CC BY 4.0</a>
                      {' '}· Place names: <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white">GeoNames</a>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Elevation is returned by the forecast endpoint; never use a guessed campus value. */}
            {weather?.altitudeMeters !== undefined && weather.altitudeFeet !== undefined && (
              <div className={`p-5 sm:p-6 rounded-3xl ${glassPanel} flex items-center justify-between`}>
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Mountain className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-xs uppercase font-extrabold tracking-wider text-emerald-700 dark:text-emerald-400">
                      Approx. Model Elevation
                    </h4>
                    <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                      {Math.round(weather.altitudeMeters).toLocaleString()} metres
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      ({Math.round(weather.altitudeFeet).toLocaleString()} feet above sea level; model terrain estimate)
                    </p>
                  </div>
                </div>
                <Compass className="w-8 h-8 text-emerald-600/40 dark:text-emerald-400/40 hidden sm:block" />
              </div>
            )}

            {/* Directions Note */}
            <div className={`p-5 rounded-2xl ${glassPanel} text-sm text-slate-600 dark:text-slate-300 space-y-3`}>
              <div className="flex items-center space-x-2 text-emerald-700 dark:text-emerald-400 font-bold">
                <Navigation className="w-4 h-4" />
                <span>Travel Directions</span>
              </div>

              <div className="space-y-2.5 text-xs leading-relaxed">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 w-6 h-6 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Car className="w-3.5 h-3.5" />
                  </div>
                  <p className="text-slate-700 dark:text-slate-200">
                    <strong className="font-bold text-slate-900 dark:text-white">By Personal Vehicle: </strong>
                    From Nairobi or Thika, pass Blue Post and take the road to Gatanga. Continue straight along the tarmac through Gatanga and Kirwara all the way to Gatura. The school is located 200m from Gatura town center.
                  </p>
                </div>

                <div className="flex items-start gap-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <div className="mt-0.5 w-6 h-6 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Bus className="w-3.5 h-3.5" />
                  </div>
                  <p className="text-slate-700 dark:text-slate-200">
                    <strong className="font-bold text-slate-900 dark:text-white">By Public Transport (Matatu): </strong>
                    From Thika, walk to Naivas Supermarket and board a{' '}
                    <span className="font-semibold text-emerald-800 dark:text-emerald-300">TKN Travellers</span>{' '}
                    Nissan matatu heading to Gatura. It follows the Blue Post – Gatanga – Kirwara route directly to Gatura town, 200m from the school.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Embedded Google Map */}
          <div className="lg:col-span-7 h-[450px] lg:h-auto min-h-[420px] rounded-3xl overflow-hidden border border-slate-200 dark:border-emerald-500/30 shadow-md relative group">
            <iframe
              title="St. Teresa Gatura Girls Senior School Google Map"
              src={`https://maps.google.com/maps?q=${encodeURIComponent(location ? `${location.latitude},${location.longitude}` : 'Gatura, Gatanga, Murang’a County, Kenya')}&hl=en&z=16&output=embed`}
              className="w-full h-full border-0 filter grayscale-[20%] contrast-[110%] group-hover:grayscale-0 transition-all duration-500"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />

            {/* Floating Overlay Badge on Map */}
            <div className={`absolute top-4 left-4 p-4 rounded-2xl ${glassPanel} text-slate-900 dark:text-white max-w-xs space-y-1.5`}>
              <div className="flex items-center space-x-2 text-emerald-700 dark:text-emerald-400 font-bold text-xs uppercase">
                <MapPin className="w-4 h-4" />
                <span>Gatura Search Result</span>
              </div>
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">St. Teresa Gatura Girls Senior School</h4>
              <p className="text-xs text-slate-600 dark:text-slate-300">Gatura Town, Gatanga, Murang&apos;a County</p>
              <div className="pt-1 border-t border-slate-200/60 dark:border-white/10">
                <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                  {location
                    ? `Search result: ${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`
                    : loadingLocation ? 'Searching for Gatura…' : 'Place coordinates unavailable'}
                </p>
              </div>
            </div>

            <a
              href={`https://www.google.com/maps?q=${encodeURIComponent(location ? `${location.latitude},${location.longitude}` : 'Gatura, Gatanga, Murang’a County, Kenya')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="absolute bottom-4 right-4 px-4 py-2.5 rounded-xl bg-emerald-700/90 backdrop-blur-md hover:bg-emerald-800 text-white font-bold text-xs shadow-xl flex items-center space-x-2 transition-transform hover:scale-105"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};