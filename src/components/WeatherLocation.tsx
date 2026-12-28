import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
  Cloud,
  CloudFog,
  CloudLightning,
  Moon,
  Sunrise,
  Sunset,
  Car,
  Bus,
  Umbrella,
} from 'lucide-react';
import { WeatherData, WeatherHourlyPoint } from '../types';

const GATURA_LAT = -0.859845;
const GATURA_LON = 36.860207;

const glassPanel =
  'bg-white/75 dark:bg-slate-800/60 backdrop-blur-2xl backdrop-saturate-150 border border-slate-200 dark:border-white/15 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.6),0_8px_24px_-6px_rgba(15,23,42,0.12)] dark:shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08),0_8px_24px_-6px_rgba(0,0,0,0.45)]';

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
const degToCompass = (deg: number) => COMPASS_POINTS[Math.round(deg / 45) % 8];

/** Official Open-Meteo / WMO Weather interpretation codes */
const describeWeatherCode = (code: number): string => {
  switch (code) {
    case 0:  return 'Clear Sky';
    case 1:  return 'Mainly Clear';
    case 2:  return 'Partly Cloudy';
    case 3:  return 'Overcast';
    case 45: return 'Fog';
    case 48: return 'Depositing Rime Fog';
    case 51: return 'Light Drizzle';
    case 53: return 'Moderate Drizzle';
    case 55: return 'Dense Drizzle';
    case 56: return 'Light Freezing Drizzle';
    case 57: return 'Dense Freezing Drizzle';
    case 61: return 'Slight Rain';
    case 63: return 'Moderate Rain';
    case 65: return 'Heavy Rain';
    case 66: return 'Light Freezing Rain';
    case 67: return 'Heavy Freezing Rain';
    case 71: return 'Slight Snowfall';
    case 73: return 'Moderate Snowfall';
    case 75: return 'Heavy Snowfall';
    case 77: return 'Snow Grains';
    case 80: return 'Slight Rain Showers';
    case 81: return 'Moderate Rain Showers';
    case 82: return 'Violent Rain Showers';
    case 85: return 'Slight Snow Showers';
    case 86: return 'Heavy Snow Showers';
    case 95: return 'Thunderstorm';
    case 96: return 'Thunderstorm with Slight Hail';
    case 97: return 'Heavy Thunderstorm';
    case 99: return 'Thunderstorm with Heavy Hail';
    default: return 'Mountain Breeze';
  }
};

const getGaturaHour = (): number => {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Nairobi',
      hour: '2-digit',
      hour12: false,
    }).formatToParts(new Date());
    return Number(parts.find((p) => p.type === 'hour')?.value ?? 12);
  } catch {
    return 12;
  }
};

const getGaturaClock = (): string => {
  try {
    return new Intl.DateTimeFormat('en-KE', {
      timeZone: 'Africa/Nairobi',
      hour: '2-digit',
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
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${mStr} ${suffix}`;
};

const renderMiniIcon = (code: number, isDay = true) => {
  if (code >= 95) return <CloudLightning className="w-4 h-4 text-amber-200" />;
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return <CloudRain className="w-4 h-4 text-sky-200" />;
  }
  if (code === 45 || code === 48) return <CloudFog className="w-4 h-4 text-slate-200" />;
  if (code === 3) return <Cloud className="w-4 h-4 text-slate-200" />;
  if (code === 0 || code === 1) {
    return isDay
      ? <Sun className="w-4 h-4 text-amber-200" />
      : <Moon className="w-4 h-4 text-indigo-100" />;
  }
  return isDay
    ? <CloudSun className="w-4 h-4 text-amber-100" />
    : <Cloud className="w-4 h-4 text-slate-200" />;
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
  const [weather, setWeather] = useState<WeatherData>({
    temperature: 19,
    condition: 'Mountain Climate',
    humidity: 68,
    windSpeed: 11,
    precipitationProb: 20,
    altitudeMeters: 1880,
    altitudeFeet: 6168,
    locationName: 'Gatura, Gatanga Sub-County',
    subCounty: 'Gatanga',
    county: "Murang'a County, Kenya",
    cloudCover: 40,
    isDay: getGaturaHour() >= 6 && getGaturaHour() < 19,
    weatherCode: 2,
    isLive: false,
  });

  const [loadingWeather, setLoadingWeather] = useState(true);
  const [clock, setClock] = useState(() => getGaturaClock());
  const [lastFetchFailed, setLastFetchFailed] = useState(false);

  const fetchGaturaWeather = useCallback(async () => {
    setLoadingWeather(true);
    setLastFetchFailed(false);

    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${GATURA_LAT}&longitude=${GATURA_LON}` +
        `&timezone=Africa%2FNairobi&forecast_days=2` +
        `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,cloud_cover,is_day,precipitation` +
        `&hourly=temperature_2m,weather_code,precipitation_probability` +
        `&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset`;

      const res = await fetch(url);
      if (!res.ok) throw new Error('Weather API unavailable');

      const data = await res.json();
      const c = data.current;
      const code = Number(c.weather_code ?? 2);

      // Find the current hour index
      const hourlyTimes: string[] = data.hourly?.time ?? [];
      const currentHourPrefix = typeof c.time === 'string' ? c.time.slice(0, 13) : '';
      let startIdx = hourlyTimes.findIndex((t) => t.startsWith(currentHourPrefix));
      if (startIdx < 0) startIdx = 0;

      // Next 4 upcoming hours
      const upcomingHourly: WeatherHourlyPoint[] = [];
      for (let i = startIdx + 1; i <= startIdx + 4 && i < hourlyTimes.length; i++) {
        const hh = hourlyTimes[i]?.split('T')[1]?.slice(0, 2) ?? '00';
        const hNum = Number(hh);
        const h12 = hNum % 12 || 12;
        const suffix = hNum >= 12 ? 'PM' : 'AM';

        upcomingHourly.push({
          timeLabel: `${h12} ${suffix}`,
          temp: Math.round(data.hourly.temperature_2m?.[i] ?? c.temperature_2m),
          precipProb: Math.round(data.hourly.precipitation_probability?.[i] ?? 0),
          weatherCode: Number(data.hourly.weather_code?.[i] ?? code),
        });
      }

      const currentPrecipProb = Math.round(
        data.hourly?.precipitation_probability?.[startIdx] ?? 0
      );

      setWeather((prev) => ({
        ...prev,
        temperature: Math.round(c.temperature_2m),
        feelsLike: Math.round(c.apparent_temperature ?? c.temperature_2m),
        humidity: Math.round(c.relative_humidity_2m),
        windSpeed: Math.round(c.wind_speed_10m),
        windDirection: degToCompass(Number(c.wind_direction_10m ?? 0)),
        precipitation: Number(c.precipitation ?? 0),
        precipitationProb: currentPrecipProb,
        tempHigh: Math.round(data.daily?.temperature_2m_max?.[0] ?? c.temperature_2m),
        tempLow: Math.round(data.daily?.temperature_2m_min?.[0] ?? c.temperature_2m),
        sunrise: formatIsoClock(data.daily?.sunrise?.[0]),
        sunset: formatIsoClock(data.daily?.sunset?.[0]),
        condition: describeWeatherCode(code),
        cloudCover: Math.round(c.cloud_cover ?? 35),
        isDay: c.is_day === 1,
        weatherCode: code,
        hourly: upcomingHourly,
        updatedAt: getGaturaClock(),
        isLive: true,
      }));
    } catch {
      setLastFetchFailed(true);
      setWeather((prev) => ({ ...prev, isLive: false }));
    } finally {
      setLoadingWeather(false);
    }
  }, []);

  useEffect(() => {
    fetchGaturaWeather();
    const weatherTimer = window.setInterval(fetchGaturaWeather, 10 * 60 * 1000);
    const clockTimer = window.setInterval(() => setClock(getGaturaClock()), 30 * 1000);

    return () => {
      window.clearInterval(weatherTimer);
      window.clearInterval(clockTimer);
    };
  }, [fetchGaturaWeather]);

  const scene = useMemo(() => {
    const code = weather.weatherCode ?? 2;
    const isNight = !weather.isDay;
    const hour = getGaturaHour();

    const isStorm = code >= 95;
    const isRaining =
      !isStorm &&
      ((code >= 51 && code <= 67) || (code >= 80 && code <= 82));
    const isHeavyRain = code === 65 || code === 82 || isStorm;
    const isMisty =
      code === 45 ||
      code === 48 ||
      (weather.humidity >= 88 && (weather.cloudCover ?? 0) >= 70);
    const isOvercast = code === 3 || (weather.cloudCover ?? 0) >= 80;
    const isGoldenHour =
      !isNight && !isRaining && !isStorm && (hour <= 7 || hour >= 17);
    const isSunny =
      !isNight && !isRaining && !isStorm && !isMisty && (code === 0 || code === 1);

    let skyGradient = 'linear-gradient(165deg, #1e5f8c 0%, #3d84a8 48%, #8ab4c9 100%)';
    let ridgeFar = '#204a59';
    let ridgeMid = '#153835';
    let ridgeNear = '#0b221a';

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
    } else if (isRaining) {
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
      isSunny,
      isGoldenHour,
      skyGradient,
      ridgeFar,
      ridgeMid,
      ridgeNear,
      cloudOpacity: Math.min(0.82, Math.max(0.12, (weather.cloudCover ?? 35) / 100)),
    };
  }, [weather]);

  const MainIcon = scene.isStorm
    ? CloudLightning
    : scene.isRaining
    ? CloudRain
    : scene.isMisty
    ? CloudFog
    : scene.isSunny
    ? Sun
    : scene.isNight
    ? Moon
    : CloudSun;

  return (
    <section id="location" className="surface-alt py-24 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
          <div className="eyebrow">
            <MapPin className="w-4 h-4" />
            <span>Campus Location &amp; Live Climate</span>
          </div>
          <h2 className="section-title">
            Find Us in the Foothills of <em>Aberdare</em>
          </h2>
          <span className="section-rule" aria-hidden="true" />
          <p className="text-slate-600 dark:text-slate-300 text-base sm:text-lg font-light">
            Located in Gatura, Murang&apos;a County — offering a cool, crisp, serene mountain atmosphere ideal for focused learning.
          </p>
        </div>

        {/* Location & Map Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left Column */}
          <div className="lg:col-span-5 space-y-5 flex flex-col justify-between">
            {/* Atmospheric Window */}
            <div className="relative rounded-3xl p-[6px] bg-gradient-to-b from-slate-200 via-slate-300/80 to-slate-400/70 dark:from-slate-700 dark:via-slate-800 dark:to-slate-900 shadow-[0_24px_48px_-16px_rgba(15,23,42,0.28)] dark:shadow-[0_24px_48px_-16px_rgba(0,0,0,0.65)]">
              <div
                className="relative rounded-[19px] overflow-hidden text-white p-5 sm:p-6 min-h-[360px] flex flex-col justify-between"
                style={{ background: scene.skyGradient }}
              >
                {/* Stars */}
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

                {/* Sun glow */}
                {!scene.isNight && !scene.isRaining && !scene.isStorm && (
                  <div
                    className={`absolute -top-14 -right-12 w-56 h-56 rounded-full pointer-events-none ${
                      scene.isGoldenHour ? 'bg-amber-300/45' : 'bg-amber-100/40'
                    } blur-3xl animate-pulse-glow`}
                    aria-hidden="true"
                  />
                )}

                {/* Moon */}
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

                {/* Cloud layer */}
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

                {/* Mountain ridges */}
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

                {/* Mist */}
                {scene.isMisty && (
                  <div
                    className="absolute bottom-8 inset-x-[-20%] h-24 bg-gradient-to-r from-transparent via-white/30 to-transparent blur-2xl pointer-events-none animate-weather-mist"
                    aria-hidden="true"
                  />
                )}

                {/* Storm flash */}
                {scene.isStorm && (
                  <div
                    className="absolute inset-0 bg-sky-100 pointer-events-none animate-weather-flash"
                    aria-hidden="true"
                  />
                )}

                {/* Rain */}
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

                {/* Glass reflection */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(125deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.04) 28%, transparent 45%, transparent 78%, rgba(255,255,255,0.08) 100%)',
                    boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45), inset 0 0 0 1px rgba(255,255,255,0.18)',
                  }}
                  aria-hidden="true"
                />

                {/* Readability scrim */}
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(8,18,24,0.26) 0%, rgba(8,18,24,0.06) 42%, rgba(7,18,14,0.72) 100%)',
                  }}
                  aria-hidden="true"
                />

                {/* Content */}
                <div className="relative z-10 flex flex-col justify-between gap-5 h-full">
                  {/* Top bar */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/80">
                        {weather.isLive ? 'Live Campus Weather' : 'Gatura Mountain Climate'}
                        {clock ? ` · ${clock} EAT` : ''}
                      </p>
                      <h3 className="text-base sm:text-lg font-bold tracking-tight text-white drop-shadow-sm">
                        {weather.locationName}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={fetchGaturaWeather}
                      disabled={loadingWeather}
                      aria-label="Refresh live weather"
                      title="Refresh live weather"
                      className="h-9 w-9 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 flex items-center justify-center text-white transition-colors shrink-0 disabled:opacity-60"
                    >
                      <RefreshCw className={`w-4 h-4 ${loadingWeather ? 'animate-spin' : ''}`} />
                    </button>
                  </div>

                  {/* Hero temperature */}
                  <div className="flex items-end justify-between gap-4 py-1">
                    <div>
                      <div className="flex items-center gap-3">
                        <MainIcon className="w-10 h-10 text-amber-100 drop-shadow shrink-0" />
                        <span className="text-5xl sm:text-6xl font-bold tracking-tight tabular-nums leading-none drop-shadow-sm">
                          {weather.temperature}°
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-medium text-white/95 flex flex-wrap items-center gap-x-2">
                        <span>{weather.condition}</span>
                        {weather.feelsLike !== undefined && (
                          <>
                            <span aria-hidden="true" className="text-white/55">·</span>
                            <span className="text-white/80 tabular-nums">
                              Feels like {weather.feelsLike}°
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    {weather.tempHigh !== undefined && weather.tempLow !== undefined && (
                      <div className="text-right text-xs text-white/85 tabular-nums shrink-0 pb-1">
                        <p className="font-semibold">
                          H: {weather.tempHigh}° &nbsp; L: {weather.tempLow}°
                        </p>
                        {weather.sunrise && weather.sunset && (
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

                  {/* Telemetry + hourly */}
                  <div className="space-y-3 pt-3 border-t border-white/20">
                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div>
                        <Droplets className="w-3.5 h-3.5 mx-auto text-sky-200 mb-0.5" />
                        <p className="text-[10px] text-white/70">Humidity</p>
                        <p className="text-xs font-semibold tabular-nums">{weather.humidity}%</p>
                      </div>
                      <div>
                        <Wind className="w-3.5 h-3.5 mx-auto text-emerald-200 mb-0.5" />
                        <p className="text-[10px] text-white/70">Wind</p>
                        <p className="text-xs font-semibold tabular-nums">
                          {weather.windSpeed}{' '}
                          <span className="text-[10px] font-normal">km/h</span>
                          {weather.windDirection ? ` ${weather.windDirection}` : ''}
                        </p>
                      </div>
                      <div>
                        <Cloud className="w-3.5 h-3.5 mx-auto text-slate-200 mb-0.5" />
                        <p className="text-[10px] text-white/70">Clouds</p>
                        <p className="text-xs font-semibold tabular-nums">
                          {weather.cloudCover ?? 35}%
                        </p>
                      </div>
                      <div>
                        <Umbrella className="w-3.5 h-3.5 mx-auto text-amber-200 mb-0.5" />
                        <p className="text-[10px] text-white/70">Rain</p>
                        <p className="text-xs font-semibold tabular-nums">
                          {weather.precipitationProb}%
                        </p>
                      </div>
                    </div>

                    {weather.hourly && weather.hourly.length > 0 && (
                      <div className="grid grid-cols-4 gap-2 pt-2.5 border-t border-white/15 text-center">
                        {weather.hourly.map((pt) => (
                          <div key={pt.timeLabel} className="flex flex-col items-center gap-0.5">
                            <span className="text-[10px] text-white/70 tabular-nums">
                              {pt.timeLabel}
                            </span>
                            {renderMiniIcon(pt.weatherCode, !scene.isNight)}
                            <span className="text-xs font-semibold tabular-nums">{pt.temp}°</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {!weather.isLive && !loadingWeather && (
                      <p className="text-[11px] text-white/75 text-center">
                        {lastFetchFailed
                          ? 'Live data temporarily unavailable · Showing typical Aberdare climate'
                          : 'Showing typical Aberdare climate · Tap refresh to load live data'}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Altitude Card */}
            <div className={`p-5 sm:p-6 rounded-3xl ${glassPanel} flex items-center justify-between`}>
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Mountain className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-xs uppercase font-extrabold tracking-wider text-emerald-700 dark:text-emerald-400">
                    Campus Altitude
                  </h4>
                  <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                    {weather.altitudeMeters} meters
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    ({weather.altitudeFeet} feet above sea level)
                  </p>
                </div>
              </div>
              <Compass className="w-8 h-8 text-emerald-600/40 dark:text-emerald-400/40 hidden sm:block" />
            </div>

            {/* Directions */}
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
                    <strong className="font-bold text-slate-900 dark:text-white">
                      By Personal Vehicle:{' '}
                    </strong>
                    From Nairobi or Thika, pass Blue Post and take the road to Gatanga. Continue
                    straight along the tarmac through Gatanga and Kirwara all the way to Gatura.
                    The school is located 200 m from Gatura town center.
                  </p>
                </div>

                <div className="flex items-start gap-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <div className="mt-0.5 w-6 h-6 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Bus className="w-3.5 h-3.5" />
                  </div>
                  <p className="text-slate-700 dark:text-slate-200">
                    <strong className="font-bold text-slate-900 dark:text-white">
                      By Public Transport (Matatu):{' '}
                    </strong>
                    From Thika, walk to Naivas Supermarket and board a{' '}
                    <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                      TKN Travellers
                    </span>{' '}
                    Nissan matatu heading to Gatura. It follows the Blue Post – Gatanga – Kirwara
                    route directly to Gatura town, 200 m from the school.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column – Map */}
          <div className="lg:col-span-7 h-[450px] lg:h-auto min-h-[420px] rounded-3xl overflow-hidden border border-slate-200 dark:border-emerald-500/30 shadow-md relative group">
            <iframe
              title="St. Teresa Gatura Girls Senior School Google Map"
              src={`https://maps.google.com/maps?q=${GATURA_LAT},${GATURA_LON}&hl=en&z=16&output=embed`}
              className="w-full h-full border-0 filter grayscale-[20%] contrast-[110%] group-hover:grayscale-0 transition-all duration-500"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />

            <div
              className={`absolute top-4 left-4 p-4 rounded-2xl ${glassPanel} text-slate-900 dark:text-white max-w-xs space-y-1.5`}
            >
              <div className="flex items-center space-x-2 text-emerald-700 dark:text-emerald-400 font-bold text-xs uppercase">
                <MapPin className="w-4 h-4" />
                <span>Pinned Location</span>
              </div>
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                St. Teresa Gatura Girls Senior School
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Gatura Town, Gatanga, Murang&apos;a County
              </p>
              <div className="pt-1 border-t border-slate-200/60 dark:border-white/10">
                <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                  Coordinates: {GATURA_LAT}, {GATURA_LON}
                </p>
              </div>
            </div>

            <a
              href={`https://www.google.com/maps?q=${GATURA_LAT},${GATURA_LON}`}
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