/* 
   SKYE WEATHER APP — app.js
   API: WeatherAPI.com
   Features: current + 7-day forecast + 7-day history, theme engine
 */

const API_KEY = '2bc7df691a1a4e6596b164323261906';
const BASE    = 'https://api.weatherapi.com/v1';

// DOM refs
const locationInput  = document.getElementById('locationInput');
const searchBtn      = document.getElementById('searchBtn');
const placeholder    = document.getElementById('placeholder');
const weatherContent = document.getElementById('weatherContent');
const loader         = document.getElementById('loader');
const errorBox       = document.getElementById('errorBox');
const errorMsg       = document.getElementById('errorMsg');

// Hero refs
const heroLocation   = document.getElementById('heroLocation');
const heroDate       = document.getElementById('heroDate');
const heroCondition  = document.getElementById('heroCondition');
const heroTemp       = document.getElementById('heroTemp');
const heroFeels      = document.getElementById('heroFeels');
const heroIcon       = document.getElementById('heroIcon');
const heroHumidity   = document.getElementById('heroHumidity');
const heroWind       = document.getElementById('heroWind');
const heroUV         = document.getElementById('heroUV');
const heroVis        = document.getElementById('heroVis');
const heroPressure   = document.getElementById('heroPressure');
const heroAQI        = document.getElementById('heroAQI');
const tempChart      = document.getElementById('tempChart');
const pastDays       = document.getElementById('pastDays');
const futureDays     = document.getElementById('futureDays');

// 
// THEME ENGINE
function getTimeTheme() {
  const h = new Date().getHours();
  if (h >= 5  && h < 8)  return 'theme-dawn';
  if (h >= 8  && h < 18) return 'theme-day';
  if (h >= 18 && h < 21) return 'theme-dusk';
  return 'theme-night';
}

function getTempTheme(tempC) {
  if (tempC >= 40)  return 'theme-scorching';
  if (tempC >= 32)  return 'theme-hot';
  if (tempC >= 24)  return 'theme-warm';
  if (tempC >= 15)  return 'theme-mild';
  if (tempC >= 8)   return 'theme-cool';
  if (tempC >= 0)   return 'theme-cold';
  return 'theme-freezing';
}

const ALL_THEMES = [
  'theme-default','theme-dawn','theme-day','theme-dusk','theme-night',
  'theme-scorching','theme-hot','theme-warm','theme-mild',
  'theme-cool','theme-cold','theme-freezing'
];

function applyTheme(theme) {
  document.body.classList.remove(...ALL_THEMES);
  document.body.classList.add(theme);
}

// Apply time-of-day theme on load
applyTheme(getTimeTheme());


// API HELPERS


async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `HTTP ${res.status}`);
  }
  return res.json();
}

function dateStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0]; // YYYY-MM-DD
}

function fmtDate(dateString) {
  const d = new Date(dateString + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short' });
}

function weekday(dateString) {
  const d = new Date(dateString + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { weekday:'short' });
}

function aqiLabel(val) {
  if (!val) return '—';
  const labels = ['Good','Moderate','Unhealthy (SG)','Unhealthy','Very Unhealthy','Hazardous'];
  return `${val} · ${labels[Math.min(val-1, 5)] ?? '?'}`;
}


// FETCH ALL DATA


async function loadWeather(city) {
  showLoader();

  try {
    // 1. Current + 7-day forecast (days=8 to include today + 7 future)
    const forecastURL = `${BASE}/forecast.json?key=${API_KEY}&q=${encodeURIComponent(city)}&days=8&aqi=yes&alerts=no`;

    // 2. History for past 7 days (7 separate calls, batched)
    const historyDates = Array.from({length: 7}, (_, i) => dateStr(-(7 - i))); // -7 to -1

    const [forecastData, ...historyResults] = await Promise.all([
      fetchJSON(forecastURL),
      ...historyDates.map(dt =>
        fetchJSON(`${BASE}/history.json?key=${API_KEY}&q=${encodeURIComponent(city)}&dt=${dt}`)
      )
    ]);

    renderAll(forecastData, historyResults);
    applyTheme(getTempTheme(forecastData.current.temp_c));

  } catch (e) {
    showError(e.message || 'Could not load weather data.');
  }
}

// RENDER


function renderAll(forecast, historyArr) {
  const cur  = forecast.current;
  const loc  = forecast.location;
  const fDays = forecast.forecast.forecastday; // index 0 = today, 1-7 = next 7

  //Hero
  heroLocation.textContent  = `${loc.name}, ${loc.country}`;
  heroDate.textContent      = fmtDate(fDays[0].date);
  heroCondition.textContent = cur.condition.text;
  heroTemp.textContent      = `${Math.round(cur.temp_c)}°`;
  heroFeels.textContent     = `${Math.round(cur.feelslike_c)}°C`;
  heroIcon.src              = 'https:' + cur.condition.icon.replace('64x64','128x128');
  heroIcon.alt              = cur.condition.text;
  heroHumidity.textContent  = `${cur.humidity}%`;
  heroWind.textContent      = `${cur.wind_kph} km/h ${cur.wind_dir}`;
  heroUV.textContent        = cur.uv;
  heroVis.textContent       = `${cur.vis_km} km`;
  heroPressure.textContent  = `${cur.pressure_mb} hPa`;
  const aqiVal = cur.air_quality?.['us-epa-index'];
  heroAQI.textContent       = aqiLabel(aqiVal);

  //Build unified 15-day array 
  // pastDaysData: 7 history days 
  const pastData = historyArr.map(h => h.forecast.forecastday[0]);
  // today: fDays[0], future: fDays[1to7]
  const todayData  = fDays[0];
  const futureData = fDays.slice(1); // 7 days

  const todayStr = fDays[0].date;

  // Render chart 
  renderChart(pastData, todayData, futureData);

  //Render past cards
  pastDays.innerHTML = '';
  pastData.forEach(d => pastDays.appendChild(makeDayCard(d, false)));

  // Render future cards
  futureDays.innerHTML = '';
  todayData && futureDays.appendChild(makeDayCard(todayData, true)); // today first
  futureData.forEach(d => futureDays.appendChild(makeDayCard(d, false)));

  showContent();
}

//Day Card 
function makeDayCard(day, isToday) {
  const div = document.createElement('div');
  div.className = 'day-card' + (isToday ? ' today-card' : '');

  const avg = Math.round(day.day.avgtemp_c);
  const hi  = Math.round(day.day.maxtemp_c);
  const lo  = Math.round(day.day.mintemp_c);
  const rain= day.day.daily_chance_of_rain;
  const cond= day.day.condition.text;
  const icon= 'https:' + day.day.condition.icon;

  div.innerHTML = `
    <div class="dc-day">${isToday ? 'TODAY' : weekday(day.date)}</div>
    <div class="dc-date">${shortDate(day.date)}</div>
    <img class="dc-icon" src="${icon}" alt="${cond}" />
    <div class="dc-high">${hi}°</div>
    <div class="dc-low">${lo}°</div>
    <div class="dc-cond">${cond}</div>
    <div class="dc-rain">💧 ${rain}%</div>
  `;
  return div;
}

function shortDate(ds) {
  const d = new Date(ds + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day:'numeric', month:'short' });
}

// Bar Chart
function renderChart(pastData, todayData, futureData) {
  // Collect all max temps for scaling
  const allDays = [...pastData, todayData, ...futureData];
  const temps = allDays.map(d => d.day.maxtemp_c);
  const minT  = Math.min(...temps);
  const maxT  = Math.max(...temps);
  const range = maxT - minT || 1;
  const MAX_H = 130; // px, leaving room for labels

  const inner = document.createElement('div');
  inner.className = 'chart-inner';

  allDays.forEach((day, i) => {
    const isPast   = i < 7;
    const isToday  = i === 7;
    const isFuture = i > 7;
    const temp = day.day.maxtemp_c;
    const pct  = (temp - minT) / range;
    const h    = Math.round(MAX_H * 0.15 + MAX_H * 0.85 * pct);

    const col = document.createElement('div');
    col.className = 'bar-col';
    col.title = `${fmtDate(day.date)}: ${Math.round(temp)}°C`;

    const bar = document.createElement('div');
    bar.className = 'bar ' + (isPast ? 'past' : isToday ? 'today' : 'future');
    bar.style.height = '0px';
    // Animate in after mount
    setTimeout(() => { bar.style.height = h + 'px'; }, 50 + i * 40);

    const labelTop = document.createElement('div');
    labelTop.className = 'bar-label-top';
    labelTop.textContent = Math.round(temp) + '°';

    const labelBot = document.createElement('div');
    labelBot.className = 'bar-label-bot';
    labelBot.textContent = isToday ? 'Today' : weekday(day.date);

    col.appendChild(labelTop);
    col.appendChild(bar);
    col.appendChild(labelBot);
    inner.appendChild(col);
  });

  tempChart.innerHTML = '';
  tempChart.appendChild(inner);
}


// UI STATE HELPERS


function showLoader() {
  placeholder.classList.add('hidden');
  weatherContent.classList.add('hidden');
  errorBox.classList.add('hidden');
  loader.classList.remove('hidden');
}

function showContent() {
  loader.classList.add('hidden');
  errorBox.classList.add('hidden');
  placeholder.classList.add('hidden');
  weatherContent.classList.remove('hidden');
}

function showError(msg) {
  loader.classList.add('hidden');
  weatherContent.classList.add('hidden');
  placeholder.classList.add('hidden');
  errorBox.classList.remove('hidden');
  errorMsg.textContent = msg;
}


// EVENTS


searchBtn.addEventListener('click', () => {
  const city = locationInput.value.trim();
  if (city) loadWeather(city);
});

locationInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const city = locationInput.value.trim();
    if (city) loadWeather(city);
  }
});

// Default load (London) so the app isn't empty
loadWeather('LUCKNOW');
locationInput.value = 'LUCKNOW';