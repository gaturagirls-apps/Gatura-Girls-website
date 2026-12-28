import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  MapPin,
  CloudSun,
  Wind,
  Droplets,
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

const GATURA_SEARCH_TERM = 'Gatura, Kenya';
const WEATHER_API_BASE_URL = 'https://api.weatherapi.com/v1';

// Vite exposes variables prefixed with VITE_ to browser code. Add this value
// to .env.local and restart the dev server. For production, prefer a server-side
// proxy so the API key is not visible in the browser bundle or network requests.
const WEATHER_API_KEY = (
  import.meta as ImportMeta & { env?: Record<string, string | undefined> }
).env?.VITE_WEATHERAPI_KEY?.trim() ?? '';

type WeatherApiLocation = {
  name: string;
  region?: string;
  country: string;
  lat: number;
  lon: number;
  tz_id?: string;
  localtime?: string;
  localtime_epoch?: number;
  displayName: string;
};

interface WeatherApiCondition {
  text?: string;
  code?: number;
}

interface WeatherApiHour {
  time?: string;
  time_epoch?: number;
  temp_c?: number;
  is_day?: number;
  chance_of_rain?: number;
  condition?: WeatherApiCondition;
}

interface WeatherApiForecastDay {
  date?: string;
  day?: {
    maxtemp_c?: number;
    mintemp_c?: number;
  };
  astro?: {
    sunrise?: string;
    sunset?: string;
  };
  hour?: WeatherApiHour[];
}

interface WeatherApiResponse {
  location?: {
    name?: string;
    region?: string;
    country?: string;
    lat?: number;
    lon?: number;
    tz_id?: string;
    localtime?: string;
    localtime_epoch?: number;
  };
  current?: {
    last_updated?: string;
    last_updated_epoch?: number;
    temp_c?: number;
    feelslike_c?: number;
    humidity?: number;
    wind_kph?: number;
    wind_dir?: string;
    wind_degree?: number;
    gust_kph?: number;
    cloud?: number;
    is_day?: number;
    condition?: WeatherApiCondition;
  };
  forecast?: {
    forecastday?: WeatherApiForecastDay[];
  };
  error?: {
    code?: number;
    message?: string;
  };
}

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
  tempHigh?: number;
  tempLow?: number;
  sunrise?: string;
  sunset?: string;
  condition: string;
  isDay: boolean;
  // Normalised scene code used only to select the visual weather treatment.
  weatherCode: number;
  hourly: HourlyWeatherPoint[];
  updatedAt: string;
}

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const degToCompass = (deg: number): string => {
  const normalized = ((deg % 360) + 360) % 360;
  return COMPASS_POINTS[Math.round(normalized / 45) % 8];
};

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

const formatWeatherApiClock = (value?: string): string => {
  if (!value) return '';
  // WeatherAPI returns local time in YYYY-MM-DD HH:mm format for location
  // timestamps, and astro values such as "06:12 AM" for sunrise/sunset.
  const astroMatch = value.match(/^(\d{1,2}:\d{2})\s*(AM|PM)$/i);
  if (astroMatch) return `${astroMatch[1]} ${astroMatch[2].toUpperCase()}`;

  const timePart = value.includes(' ') ? value.slice(value.lastIndexOf(' ') + 1) : value;
  const match = timePart.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return value;
  const hour = Number(match[1]);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${hour12}:${match[2]} ${suffix}`;
};

const formatWeatherApiHourLabel = (value?: string): string =>
  formatWeatherApiClock(value).replace(':00 ', ' ');

const weatherApiCodeToSceneCode = (code: number): number => {
  const map: Record<number, number> = {
    1000: 0,
    1003: 2,
    1006: 3,
    1009: 3,
    1030: 45,
    1063: 61,
    1066: 71,
    1069: 61,
    1072: 51,
    1087: 95,
    1114: 73,
    1117: 75,
    1135: 45,
    1147: 48,
    1150: 51,
    1153: 51,
    1168: 56,
    1171: 57,
    1180: 61,
    1183: 61,
    1186: 63,
    1189: 63,
    1192: 65,
    1195: 65,
    1198: 66,
    1201: 67,
    1204: 61,
    1207: 63,
    1210: 71,
    1213: 71,
    1216: 73,
    1219: 73,
    1222: 75,
    1225: 75,
    1237: 77,
    1240: 80,
    1243: 81,
    1246: 82,
    1249: 80,
    1252: 81,
    1255: 85,
    1258: 86,
    1261: 85,
    1264: 86,
    1273: 95,
    1276: 95,
    1279: 95,
    1282: 95,
  };
  return map[code] ?? -1;
};

const normalisePlaceName = (value: string): string =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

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
  const [location, setLocation] = useState<WeatherApiLocation | null>(null);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [clock, setClock] = useState(() => getGaturaClock());
  const requestRef = useRef<AbortController | null>(null);

  // One WeatherAPI forecast request performs the Gatura text lookup and returns
  // current conditions, a 3-day forecast and the matched location coordinates.
  const fetchGaturaWeather = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoadingWeather(true);

    try {
      if (!WEATHER_API_KEY) {
        throw new Error(
          'WeatherAPI key is missing. Add VITE_WEATHERAPI_KEY to your .env.local file and restart the development server.'
        );
      }

      const params = new URLSearchParams({
        key: WEATHER_API_KEY,
        q: GATURA_SEARCH_TERM,
        days: '3',
        aqi: 'no',
        alerts: 'no',
      });
      const response = await fetch(
        `${WEATHER_API_BASE_URL}/forecast.json?${params.toString()}`,
        { signal: controller.signal, cache: 'no-store' }
      );

      const data = (await response.json()) as WeatherApiResponse;
      if (!response.ok || data.error) {
        const apiMessage = data.error?.message;
        if (data.error?.code === 1006) {
          throw new Error('WeatherAPI could not find Gatura. Try checking the place name in the search query.');
        }
        if (data.error?.code === 2006) {
          throw new Error('WeatherAPI rejected the key. Check VITE_WEATHERAPI_KEY in your environment settings.');
        }
        if (data.error?.code === 2007 || data.error?.code === 2011) {
          throw new Error('The WeatherAPI monthly call limit for this key has been reached. Please try again next month or review the key limit.');
        }
        if (data.error?.code === 2008 || data.error?.code === 2009) {
          throw new Error('The WeatherAPI key is disabled or does not have access to this resource.');
        }
        if (data.error?.code === 2010) {
          throw new Error('This WeatherAPI key is restricted from use by this website or IP address. Review its restrictions in the WeatherAPI dashboard.');
        }
        if (data.error?.code === 2012 || response.status === 429) {
          throw new Error('Too many WeatherAPI requests were sent at once. Please wait a moment and try again.');
        }
        if (data.error?.code === 9999) {
          throw new Error('WeatherAPI reported an internal service error. Please try again later.');
        }
        throw new Error(apiMessage || `Weather service returned HTTP ${response.status}.`);
      }

      const providerLocation = data.location;
      const current = data.current;
      const forecastDays = data.forecast?.forecastday ?? [];
      if (!providerLocation || !current || forecastDays.length === 0) {
        throw new Error('WeatherAPI returned an incomplete forecast for Gatura.');
      }

      const matchedName = providerLocation.name?.trim() ?? '';
      const matchedCountry = providerLocation.country?.trim() ?? '';
      const lat = readNumber(providerLocation.lat);
      const lon = readNumber(providerLocation.lon);
      if (
        !matchedName ||
        !normalisePlaceName(`${matchedName} ${providerLocation.region ?? ''}`).includes('gatura') ||
        normalisePlaceName(matchedCountry) !== 'kenya' ||
        lat === undefined ||
        lon === undefined
      ) {
        throw new Error(
          `WeatherAPI matched ${matchedName || 'an unknown place'}${matchedCountry ? `, ${matchedCountry}` : ''}, not Gatura, Kenya. No weather has been displayed for the wrong location.`
        );
      }

      const displayName = [matchedName, providerLocation.region, matchedCountry]
        .filter((value): value is string => Boolean(value?.trim()))
        .filter((value, index, values) => values.findIndex((other) => other.toLowerCase() === value.toLowerCase()) === index)
        .join(', ');

      const temperature = readNumber(current.temp_c);
      const feelsLike = readNumber(current.feelslike_c);
      const humidity = readNumber(current.humidity);
      const windSpeed = readNumber(current.wind_kph);
      const cloudCover = readNumber(current.cloud);
      const providerWeatherCode = readNumber(current.condition?.code);
      const currentLocalEpoch = readNumber(providerLocation.localtime_epoch);
      if (
        temperature === undefined ||
        feelsLike === undefined ||
        humidity === undefined ||
        windSpeed === undefined ||
        cloudCover === undefined ||
        providerWeatherCode === undefined
      ) {
        throw new Error('WeatherAPI returned incomplete current weather readings.');
      }

      const todayKey = providerLocation.localtime?.slice(0, 10);
      const todayForecast = forecastDays.find((day) => day.date === todayKey) ?? forecastDays[0];
      const hourlyForecast = forecastDays.flatMap((day) => day.hour ?? []);
      const currentEpoch = currentLocalEpoch ?? readNumber(current.last_updated_epoch) ?? Math.floor(Date.now() / 1000);
      const currentHour = hourlyForecast.find((hour) => {
        const hourEpoch = readNumber(hour.time_epoch);
        return hourEpoch !== undefined && hourEpoch <= currentEpoch && currentEpoch < hourEpoch + 3600;
      });

      const upcomingHourly: HourlyWeatherPoint[] = hourlyForecast
        .filter((hour) => {
          const hourEpoch = readNumber(hour.time_epoch);
          return hourEpoch !== undefined && hourEpoch > currentEpoch;
        })
        .slice(0, 4)
        .map((hour) => ({
          timeLabel: formatWeatherApiHourLabel(hour.time),
          temp: readNumber(hour.temp_c) ?? temperature,
          precipProb: readNumber(hour.chance_of_rain),
          weatherCode: weatherApiCodeToSceneCode(readNumber(hour.condition?.code) ?? providerWeatherCode),
          isDay: readNumber(hour.is_day) === 1,
        }));

      const windDirection = current.wind_dir?.trim() || (
        readNumber(current.wind_degree) !== undefined
          ? degToCompass(readNumber(current.wind_degree) as number)
          : '—'
      );
      const locationSnapshot: WeatherApiLocation = {
        name: matchedName,
        region: providerLocation.region,
        country: matchedCountry,
        lat,
        lon,
        tz_id: providerLocation.tz_id,
        localtime: providerLocation.localtime,
        localtime_epoch: providerLocation.localtime_epoch,
        displayName,
      };

      const snapshot: WeatherSnapshot = {
        temperature,
        feelsLike,
        humidity,
        windSpeed,
        windDirection,
        windGusts: readNumber(current.gust_kph),
        cloudCover,
        precipitationProb: readNumber(currentHour?.chance_of_rain),
        tempHigh: readNumber(todayForecast.day?.maxtemp_c),
        tempLow: readNumber(todayForecast.day?.mintemp_c),
        sunrise: todayForecast.astro?.sunrise,
        sunset: todayForecast.astro?.sunset,
        condition: current.condition?.text?.trim() || 'Conditions unavailable',
        isDay: readNumber(current.is_day) === 1,
        weatherCode: weatherApiCodeToSceneCode(providerWeatherCode),
        hourly: upcomingHourly,
        updatedAt: formatWeatherApiClock(current.last_updated) || formatWeatherApiClock(providerLocation.localtime),
      };

      if (controller.signal.aborted || requestRef.current !== controller) return;
      setLocation(locationSnapshot);
      setWeather(snapshot);
      setWeatherError(null);
    } catch (error) {
      if (controller.signal.aborted || requestRef.current !== controller) return;
      setWeatherError(
        error instanceof Error
          ? error.message
          : 'Weather data could not be loaded. Check the connection and try again.'
      );
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoadingWeather(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchGaturaWeather();
    // Refresh every 30 minutes to keep the number of free-tier calls modest.
    const weatherTimer = window.setInterval(() => void fetchGaturaWeather(), 30 * 60 * 1000);
    const clockTimer = window.setInterval(() => setClock(getGaturaClock()), 30 * 1000);
    return () => {
      window.clearInterval(weatherTimer);
      window.clearInterval(clockTimer);
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, [fetchGaturaWeather]);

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
      weather && !isNight && !isRaining && !isStorm && !isSnowing && !isMisty && (code === 0 || code === 1 || code === 2)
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
            Located in Gatura, Murang&apos;a County. View the campus location, travel directions and current conditions and forecasts for the surrounding area. Weather readings represent the Gatura locality matched by WeatherAPI, not measurements from an on-campus weather station.
          </p>
        </div>

        {/* Location & Map Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Column: Local Forecast & Directions */}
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
                        {weather ? 'Current Weather' : loadingWeather ? 'Loading Gatura weather' : 'Weather unavailable'}
                        {clock ? ` · ${clock} EAT` : ''}
                      </p>
                      <h3 className="text-base sm:text-lg font-bold tracking-tight text-white drop-shadow-sm">
                        {location?.displayName ?? 'Gatura, Kenya'}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => void fetchGaturaWeather()}
                      disabled={loadingWeather}
                      aria-label="Refresh Gatura weather"
                      title="Refresh Gatura weather"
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
                        <span>{weather?.condition ?? (loadingWeather ? 'Loading forecast…' : 'Forecast unavailable')}</span>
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

                    {weather && (
                      <p className="text-[10px] text-white/70 text-center">
                        WeatherAPI updated: {weather.updatedAt || 'time not supplied'} EAT
                      </p>
                    )}

                    {weatherError && (
                      <p role="status" className="text-[11px] text-amber-100 text-center">
                        {weather
                          ? `Could not refresh. Showing the previous successful update (${weather.updatedAt} EAT).`
                          : weatherError}
                      </p>
                    )}

                    {!weather && !loadingWeather && !weatherError && (
                      <p className="text-[11px] text-white/75 text-center">
                        No forecast data is available. Tap refresh to try again.
                      </p>
                    )}

                    <p className="text-[10px] text-white/65 text-center">
                      Conditions and forecasts for the Gatura area ·{' '}
                      <a href="https://www.weatherapi.com/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white">Weather data by WeatherAPI.com</a>
                    </p>
                  </div>
                </div>
              </div>
            </div>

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
              src={`https://maps.google.com/maps?q=${encodeURIComponent(location ? `${location.lat},${location.lon}` : 'Gatura, Gatanga, Murang’a County, Kenya')}&hl=en&z=16&output=embed`}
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
                    ? `Search result: ${location.lat.toFixed(5)}, ${location.lon.toFixed(5)}`
                    : loadingWeather ? 'Searching for Gatura…' : 'Place coordinates unavailable'}
                </p>
              </div>
            </div>

            <a
              href={`https://www.google.com/maps?q=${encodeURIComponent(location ? `${location.lat},${location.lon}` : 'Gatura, Gatanga, Murang’a County, Kenya')}`}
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