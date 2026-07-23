const API_KEY = 'YOUR_API_KEY';
const BASE_URL = 'https://api.openweathermap.org/data/2.5';
const isDemo = API_KEY === 'YOUR_API_KEY';

const DOM = {
  searchForm: document.getElementById('search-form'),
  searchInput: document.getElementById('search-input'),
  searchBtn: document.getElementById('search-btn'),
  geoBtn: document.getElementById('geo-btn'),
  currentWeather: document.getElementById('current-weather'),
  forecast: document.getElementById('forecast'),
  forecastCards: document.getElementById('forecast-cards'),
  favoritesList: document.getElementById('favorites-list'),
  favoritesEmpty: document.getElementById('favorites-empty'),
  loadingOverlay: document.getElementById('loading-overlay'),
  errorToast: document.getElementById('error-toast'),
  errorMessage: document.getElementById('error-message'),
  errorClose: document.getElementById('error-close'),
};

let currentCityData = null;

const WEATHER_CONDITIONS = [
  'clear sky', 'few clouds', 'scattered clouds', 'broken clouds',
  'overcast clouds', 'light rain', 'moderate rain', 'heavy rain',
  'thunderstorm', 'snow', 'mist',
];

const ICON_MAP = {
  'clear sky': '01',
  'few clouds': '02',
  'scattered clouds': '03',
  'broken clouds': '04',
  'overcast clouds': '04',
  'light rain': '10',
  'moderate rain': '10',
  'heavy rain': '09',
  'thunderstorm': '11',
  'snow': '13',
  'mist': '50',
};

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash);
}

function generateMockWeather(city) {
  const h = hashString(city.toLowerCase());
  const temp = 8 + (h % 27);
  const feelsLike = temp - 3 + (h % 5);
  const humidity = 35 + (h % 50);
  const windSpeed = (1 + (h % 16)).toFixed(1);
  const condition = WEATHER_CONDITIONS[h % WEATHER_CONDITIONS.length];
  const iconCode = ICON_MAP[condition] || '01';
  const hour = new Date().getHours();
  const timeSuffix = hour >= 6 && hour < 18 ? 'd' : 'n';

  return {
    name: city.charAt(0).toUpperCase() + city.slice(1).toLowerCase(),
    sys: { country: 'XX' },
    main: {
      temp: Math.round(temp),
      feels_like: Math.round(feelsLike),
      humidity,
      temp_min: Math.round(temp - 2),
      temp_max: Math.round(temp + 3),
    },
    wind: { speed: parseFloat(windSpeed) },
    weather: [{ description: condition, icon: iconCode + timeSuffix, main: condition.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') }],
    dt: Math.floor(Date.now() / 1000),
    timezone: 0,
  };
}

function generateMockForecast(city) {
  const h = hashString(city.toLowerCase());
  const baseTemp = 8 + (h % 27);
  const list = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let day = 0; day < 5; day++) {
    for (let slot = 0; slot < 8; slot++) {
      const dayOffset = day * 24 * 60 * 60 * 1000;
      const hours = slot * 3;
      const date = new Date(today.getTime() + dayOffset + hours * 60 * 60 * 1000);
      const dayVar = (h + day * 7 + slot * 3) % 10 - 5;
      const temp = Math.round(baseTemp + dayVar);
      const condition = WEATHER_CONDITIONS[(h + day * 3 + slot) % WEATHER_CONDITIONS.length];
      const iconCode = ICON_MAP[condition] || '01';
      const hour = date.getHours();
      const timeSuffix = hour >= 6 && hour < 18 ? 'd' : 'n';

      list.push({
        dt: Math.floor(date.getTime() / 1000),
        main: {
          temp,
          temp_min: Math.round(temp - 2),
          temp_max: Math.round(temp + 3),
          humidity: 35 + ((h + day * 5 + slot * 2) % 50),
        },
        weather: [{ description: condition, icon: iconCode + timeSuffix }],
        wind: { speed: parseFloat((1 + ((h + day * 3 + slot) % 16)).toFixed(1)) },
      });
    }
  }

  return { list };
}

async function apiFetch(endpoint, params) {
  const query = new URLSearchParams({ appid: API_KEY, units: 'metric', ...params });
  const url = `${BASE_URL}/${endpoint}?${query}`;
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = body.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return res.json();
}

function showLoading() {
  DOM.loadingOverlay.classList.add('visible');
}

function hideLoading() {
  DOM.loadingOverlay.classList.remove('visible');
}

function showError(msg) {
  DOM.errorMessage.textContent = msg;
  DOM.errorToast.classList.add('visible');
}

function hideError() {
  DOM.errorToast.classList.remove('visible');
}

async function fetchWeather(query) {
  if (isDemo) {
    await new Promise(r => setTimeout(r, 400 + Math.random() * 300));
    return generateMockWeather(query);
  }
  const isCoord = typeof query === 'object' && query.lat !== undefined;
  const params = isCoord ? { lat: query.lat, lon: query.lon } : { q: query };
  return apiFetch('weather', params);
}

async function fetchForecast(query) {
  if (isDemo) {
    await new Promise(r => setTimeout(r, 300 + Math.random() * 200));
    return generateMockForecast(query);
  }
  const isCoord = typeof query === 'object' && query.lat !== undefined;
  const params = isCoord ? { lat: query.lat, lon: query.lon } : { q: query };
  return apiFetch('forecast', params);
}

function getWeatherIconUrl(icon) {
  return `https://openweathermap.org/img/wn/${icon}@2x.png`;
}

function getDayName(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function displayWeather(data) {
  currentCityData = data;

  const { name, sys, main, wind, weather, dt, timezone } = data;
  const [w] = weather;
  const temp = Math.round(main.temp);
  const feelsLike = Math.round(main.feels_like);
  const favBtn = favorites.some(f => f.toLowerCase() === name.toLowerCase())
    ? '<button class="weather-fav-btn is-favorite" data-city="' + name + '" aria-label="Remove from favorites">&#9733;</button>'
    : '<button class="weather-fav-btn" data-city="' + name + '" aria-label="Add to favorites">&#9734;</button>';

  DOM.currentWeather.innerHTML = `
    <div class="weather-card">
      <div class="weather-header">
        <div>
          <div class="weather-city">
            ${name}<span class="weather-country">${sys.country || ''}</span>
          </div>
        </div>
        ${favBtn}
      </div>
      <div class="weather-body">
        <img class="weather-icon" src="${getWeatherIconUrl(w.icon)}" alt="${w.description}" loading="lazy">
        <div class="weather-temp">
          ${temp}<span class="weather-temp-unit">&deg;C</span>
        </div>
      </div>
      <div class="weather-description">${w.description}</div>
      <div class="weather-details">
        <div class="weather-detail">
          <div class="weather-detail-label">Feels Like</div>
          <div class="weather-detail-value">${feelsLike}&deg;</div>
        </div>
        <div class="weather-detail">
          <div class="weather-detail-label">Humidity</div>
          <div class="weather-detail-value">${main.humidity}%</div>
        </div>
        <div class="weather-detail">
          <div class="weather-detail-label">Wind</div>
          <div class="weather-detail-value">${wind.speed} m/s</div>
        </div>
      </div>
    </div>
  `;

  DOM.forecast.classList.remove('hidden');

  const favBtnEl = DOM.currentWeather.querySelector('.weather-fav-btn');
  if (favBtnEl) {
    favBtnEl.addEventListener('click', () => toggleFavorite(name));
  }
}

function displayForecast(data) {
  const { list } = data;

  const dailyMap = {};
  for (const item of list) {
    const date = new Date(item.dt * 1000);
    const key = date.toISOString().split('T')[0];
    if (!dailyMap[key]) {
      dailyMap[key] = {
        date: key,
        temps: [],
        items: [],
      };
    }
    dailyMap[key].temps.push(item.main.temp);
    dailyMap[key].items.push(item);
  }

  const days = Object.values(dailyMap).slice(0, 5);

  DOM.forecastCards.innerHTML = days.map((day, i) => {
    const middayItem = day.items.find(item => {
      const h = new Date(item.dt * 1000).getHours();
      return h >= 11 && h <= 14;
    }) || day.items[Math.floor(day.items.length / 2)];

    const w = middayItem.weather[0];
    const high = Math.round(Math.max(...day.temps));
    const low = Math.round(Math.min(...day.temps));
    const temp = Math.round(middayItem.main.temp);
    const dayName = getDayName(day.date);

    return `
      <div class="forecast-card">
        <div class="forecast-day">${dayName}</div>
        <img class="forecast-icon" src="${getWeatherIconUrl(w.icon)}" alt="${w.description}" loading="lazy">
        <div class="forecast-temp">${temp}&deg;</div>
        <div class="forecast-temp-range">H:${high}&deg; L:${low}&deg;</div>
      </div>
    `;
  }).join('');
}

async function loadCity(query) {
  hideError();
  showLoading();
  DOM.currentWeather.innerHTML = '';
  DOM.forecast.classList.add('hidden');

  try {
    const [weatherData, forecastData] = await Promise.all([
      fetchWeather(query),
      fetchForecast(query),
    ]);
    displayWeather(weatherData);
    displayForecast(forecastData);
  } catch (err) {
    showError(err.message || 'Failed to load weather data. Please try again.');
    DOM.forecast.classList.add('hidden');
  } finally {
    hideLoading();
  }
}

function handleSearch(e) {
  e.preventDefault();
  const city = DOM.searchInput.value.trim();
  if (!city) return;
  loadCity(city);
  DOM.searchInput.blur();
}

function handleGeolocation() {
  if (!navigator.geolocation) {
    showError('Geolocation is not supported by your browser.');
    return;
  }

  hideError();
  showLoading();
  DOM.currentWeather.innerHTML = '';
  DOM.forecast.classList.add('hidden');

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const coords = { lat: position.coords.latitude, lon: position.coords.longitude };
      try {
        const [weatherData, forecastData] = await Promise.all([
          fetchWeather(coords),
          fetchForecast(coords),
        ]);
        displayWeather(weatherData);
        displayForecast(forecastData);
        DOM.searchInput.value = weatherData.name;
      } catch (err) {
        showError(err.message || 'Failed to load weather data.');
      } finally {
        hideLoading();
      }
    },
    (err) => {
      hideLoading();
      let msg = 'Unable to retrieve your location.';
      if (err.code === 1) msg = 'Location access denied. Please enable it in your browser settings.';
      else if (err.code === 2) msg = 'Location unavailable. Please try again.';
      else if (err.code === 3) msg = 'Location request timed out. Please try again.';
      showError(msg);
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 }
  );
}

// ─── Favorites ───

let favorites = [];

function loadFavorites() {
  try {
    const stored = localStorage.getItem('weather-favorites');
    favorites = stored ? JSON.parse(stored) : [];
  } catch {
    favorites = [];
  }
  renderFavorites();
}

function saveFavorites() {
  try {
    localStorage.setItem('weather-favorites', JSON.stringify(favorites));
  } catch { }
  renderFavorites();
}

function renderFavorites() {
  DOM.favoritesList.innerHTML = '';
  if (favorites.length === 0) {
    DOM.favoritesEmpty.style.display = 'block';
    return;
  }
  DOM.favoritesEmpty.style.display = 'none';
  DOM.favoritesList.innerHTML = favorites.map(city => `
    <div class="favorite-chip" data-city="${city}">
      <span>${city}</span>
      <button class="favorite-chip-remove" data-city="${city}" aria-label="Remove ${city}">&times;</button>
    </div>
  `).join('');
}

function toggleFavorite(city) {
  const key = city.toLowerCase();
  const idx = favorites.findIndex(f => f.toLowerCase() === key);

  if (idx === -1) {
    favorites.push(city);
  } else {
    favorites.splice(idx, 1);
  }
  saveFavorites();

  if (currentCityData && currentCityData.name.toLowerCase() === key) {
    displayWeather(currentCityData);
  }
}

function removeFavorite(city) {
  const key = city.toLowerCase();
  favorites = favorites.filter(f => f.toLowerCase() !== key);
  saveFavorites();
}

// ─── Event Delegation ───

DOM.favoritesList.addEventListener('click', (e) => {
  const removeBtn = e.target.closest('.favorite-chip-remove');
  if (removeBtn) {
    e.stopPropagation();
    removeFavorite(removeBtn.dataset.city);
    return;
  }

  const chip = e.target.closest('.favorite-chip');
  if (chip) {
    loadCity(chip.dataset.city);
  }
});

DOM.searchForm.addEventListener('submit', handleSearch);
DOM.geoBtn.addEventListener('click', handleGeolocation);
DOM.errorClose.addEventListener('click', hideError);

// ─── Init ───

loadFavorites();

if (navigator.geolocation) {
  handleGeolocation();
} else {
  loadCity('London');
}
