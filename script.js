const API_KEY = "ebfe2dab8da0ca642a5b2530cc01ac95";
const BASE_URL = "https://api.openweathermap.org/data/2.5";

const HISTORY_KEY = "weatherSearchHistory";
const searchBtn = document.getElementById("searchBtn");
const cityInput = document.getElementById("cityInput");
const unitSelect = document.getElementById("unitSelect");
const errorMessage = document.getElementById("errorMessage");
const historyList = document.getElementById("historyList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const locationBtn = document.getElementById("locationBtn");
const hourlyStrip = document.getElementById("hourlyStrip");
const localTime = document.getElementById("localTime");
const shortCondition = document.getElementById("shortCondition");
const feelsLike = document.getElementById("feelsLike");
const sunriseTime = document.getElementById("sunriseTime");
const sunsetTime = document.getElementById("sunsetTime");
const visibility = document.getElementById("visibility");
const pressure = document.getElementById("pressure");
const loaderOverlay = document.getElementById("loaderOverlay");

let cachedWeatherData = null;
let cachedForecastData = null;
let cachedResponseUnits = "metric";

searchBtn.addEventListener("click", handleSearch);
cityInput.addEventListener("keydown", (event) => {

    if(event.key === "Enter"){

        event.preventDefault();
        handleSearch();

    }

});

cityInput.addEventListener("input", clearError);

locationBtn.addEventListener("click", () => {

    clearError();
    requestGeolocation();

});

window.addEventListener("load", () => {

    loadSearchHistory();
    const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    if(history.length){
        cityInput.value = history[0];
        fetchWeather(history[0], unitSelect.value);
    }

});

clearHistoryBtn.addEventListener("click", () => {
    localStorage.removeItem(HISTORY_KEY);
    renderSearchHistory([]);
});

function handleSearch(){

    const city = cityInput.value.trim();

    if(city === ""){

        showError("Please enter a city name.");
        return;

    }

    clearError();
    fetchWeather(city, unitSelect.value);

}

unitSelect.addEventListener("change", () => {

    if(!cachedWeatherData || !cachedForecastData){

        return;

    }

    renderWeatherData(cachedWeatherData, cachedForecastData, unitSelect.value, cachedResponseUnits);

});

async function fetchWeather(city, units){

    if(API_KEY === "YOUR_OPENWEATHERMAP_API_KEY"){

        showError("Add your OpenWeatherMap API key in script.js to load weather data.");
        return;

    }

    loaderOverlay.classList.remove("hidden");
    clearError();

    const weatherUrl = `${BASE_URL}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=${units}&lang=en`;
    const forecastUrl = `${BASE_URL}/forecast?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=${units}&lang=en`;

    try{

        const [weatherResponse, forecastResponse] = await Promise.all([
            fetch(weatherUrl),
            fetch(forecastUrl)
        ]);

        if(!weatherResponse.ok || !forecastResponse.ok){

            if(weatherResponse.status === 404 || forecastResponse.status === 404){

                showError("We could not find that city. Please try another one.");
                return;

            }

            throw new Error("Weather request failed");

        }

        const weatherData = await weatherResponse.json();
        const forecastData = await forecastResponse.json();

        cachedWeatherData = weatherData;
        cachedForecastData = forecastData;
        cachedResponseUnits = units;

        renderWeatherData(weatherData, forecastData, units, units);
        addHistoryEntry(weatherData.name);

    }

    catch(error){

        console.error(error);
        showError("Unable to load weather data right now. Please try again shortly.");

    }
    finally {
        loaderOverlay.classList.add("hidden");
    }

}

function renderWeatherData(weatherData, forecastData, displayUnits, responseUnits){

    const condition = weatherData.weather?.[0]?.main || "Clear";
    const temp = convertTemperature(weatherData.main.temp, responseUnits, displayUnits);
    const tempCelsius = convertTemperature(weatherData.main.temp, responseUnits, "metric");
    const humidity = weatherData.main.humidity;
    const wind = convertSpeed(weatherData.wind.speed, responseUnits, displayUnits);
    const city = `${weatherData.name}, ${weatherData.sys.country}`;

    document.getElementById("cityName").innerText = city;
    document.getElementById("temperature").innerText = `${Math.round(temp)}°${displayUnits === "metric" ? "C" : "F"}`;
    document.getElementById("altTemperature").innerText = `${Math.round(convertTemperature(weatherData.main.temp, responseUnits, displayUnits === "metric" ? "imperial" : "metric"))}°${displayUnits === "metric" ? "F" : "C"}`;
    document.getElementById("humidity").innerText = `${humidity}%`;
    document.getElementById("wind").innerText = `${Math.round(wind)} ${displayUnits === "metric" ? "km/h" : "mph"}`;
    document.getElementById("condition").innerText = weatherData.weather?.[0]?.description || "Clear";
    document.getElementById("weatherIcon").innerHTML = getWeatherIcon(condition);
    document.getElementById("packingCondition").innerText = `Weather condition: ${weatherData.weather?.[0]?.main || "Clear"}`;

    shortCondition.innerText = weatherData.weather?.[0]?.description || "Clear";
    feelsLike.innerText = `${Math.round(convertTemperature(weatherData.main.feels_like, responseUnits, displayUnits))}°${displayUnits === "metric" ? "C" : "F"}`;
    localTime.innerText = formatLocalTime(weatherData.dt, weatherData.timezone);
    sunriseTime.innerText = formatLocalTime(weatherData.sys.sunrise, weatherData.timezone);
    sunsetTime.innerText = formatLocalTime(weatherData.sys.sunset, weatherData.timezone);
    visibility.innerText = formatVisibility(weatherData.visibility, displayUnits);
    pressure.innerText = `${weatherData.main.pressure} hPa`;

    renderHourlyForecast(forecastData, displayUnits, responseUnits);
    renderForecast(forecastData, displayUnits, responseUnits);
    renderPackingSuggestions(condition, tempCelsius, humidity);


}

function requestGeolocation(){

    if(!navigator.geolocation){

        showError("Geolocation is not supported by your browser.");
        return;

    }

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const { latitude, longitude } = position.coords;
            await fetchWeatherByCoords(latitude, longitude, unitSelect.value);
        },
        () => {
            showError("Unable to get your location. Please allow location access.");
        }
    );

}

async function fetchWeatherByCoords(lat, lon, units){

    if(API_KEY === "YOUR_OPENWEATHERMAP_API_KEY"){
        showError("Add your OpenWeatherMap API key in script.js to load weather data.");
        return;
    }

    const weatherUrl = `${BASE_URL}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=${units}&lang=en`;
    const forecastUrl = `${BASE_URL}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=${units}&lang=en`;

    try{
        const [weatherResponse, forecastResponse] = await Promise.all([
            fetch(weatherUrl),
            fetch(forecastUrl)
        ]);

        if(!weatherResponse.ok || !forecastResponse.ok){
            throw new Error("Weather request failed");
        }

        const weatherData = await weatherResponse.json();
        const forecastData = await forecastResponse.json();

        cachedWeatherData = weatherData;
        cachedForecastData = forecastData;
        cachedResponseUnits = units;

        renderWeatherData(weatherData, forecastData, units, units);
        addHistoryEntry(weatherData.name);

    } catch(error){
        console.error(error);
        showError("Unable to load weather data right now. Please try again shortly.");
    }
}

function addHistoryEntry(city){

    const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    const normalized = city.trim();

    const updated = [normalized, ...history.filter((item) => item.toLowerCase() !== normalized.toLowerCase())];
    if(updated.length > 5) updated.pop();

    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    renderSearchHistory(updated);

}

function loadSearchHistory(){

    const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    renderSearchHistory(history);

}

function renderSearchHistory(history){

    historyList.innerHTML = "";
    clearHistoryBtn.style.display = history.length ? "inline-flex" : "none";

    if(history.length === 0){
        historyList.innerHTML = "<span class='history-empty'>No recent searches</span>";
        return;
    }

    history.forEach((city) => {
        const entry = document.createElement("div");
        entry.className = "history-entry";

        const button = document.createElement("button");
        button.type = "button";
        button.className = "history-item";
        button.innerText = city;
        button.addEventListener("click", () => {
            cityInput.value = city;
            clearError();
            fetchWeather(city, unitSelect.value);
        });

        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "history-delete";
        deleteBtn.innerText = "✕";
        deleteBtn.title = `Remove ${city} from history`;
        deleteBtn.addEventListener("click", () => {
            deleteHistoryEntry(city);
        });

        entry.appendChild(button);
        entry.appendChild(deleteBtn);
        historyList.appendChild(entry);
    });
}

function deleteHistoryEntry(city){
    const history = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    const updated = history.filter((item) => item.toLowerCase() !== city.toLowerCase());
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    renderSearchHistory(updated);
}

function renderHourlyForecast(forecastData, displayUnits, responseUnits){

    hourlyStrip.innerHTML = "";
    const hours = forecastData.list.slice(0, 8);

    hours.forEach((item) => {
        const date = new Date(item.dt * 1000);
        const hour = date.toLocaleTimeString("en-US", { hour: "numeric", hour12: true });
        const temp = convertTemperature(item.main.temp, responseUnits, displayUnits);
        const icon = getWeatherIcon(item.weather[0].main);

        const hourCard = document.createElement("div");
        hourCard.className = "hour-card";
        hourCard.innerHTML = `
            <span class="hour-label">${hour}</span>
            <span class="hour-icon">${icon}</span>
            <span class="hour-temp">${Math.round(temp)}°${displayUnits === "metric" ? "C" : "F"}</span>
        `;
        hourlyStrip.appendChild(hourCard);
    });
}

function renderForecast(forecastData, displayUnits, responseUnits){

    const dailyGroups = new Map();

    forecastData.list.forEach((item) => {
        const date = new Date(item.dt * 1000);
        const dateKey = date.toISOString().slice(0, 10);
        if (!dailyGroups.has(dateKey)) {
            dailyGroups.set(dateKey, []);
        }
        dailyGroups.get(dateKey).push(item);
    });

    const forecastDays = Array.from(dailyGroups.values()).slice(0, 5).map((dayItems) => {
        const middayItem = dayItems.find((item) => item.dt_txt.includes("12:00:00")) || dayItems[Math.floor(dayItems.length / 2)] || dayItems[0];
        const date = new Date(middayItem.dt * 1000);
        const dayLabel = date.toLocaleDateString("en", { weekday: "short" });
        const highTemp = Math.max(...dayItems.map((item) => item.main.temp_max));
        const lowTemp = Math.min(...dayItems.map((item) => item.main.temp_min));

        return {
            label: dayLabel,
            icon: getWeatherIcon(middayItem.weather[0].main),
            high: convertTemperature(highTemp, responseUnits, displayUnits),
            low: convertTemperature(lowTemp, responseUnits, displayUnits)
        };
    });

    forecastDays.forEach((forecast, index) => {
        document.getElementById(`forecastDay${index}`).innerText = forecast.label;
        document.getElementById(`forecastIcon${index}`).innerHTML = forecast.icon;
        document.getElementById(`forecastTemp${index}`).innerText = `${Math.round(forecast.high)}° / ${Math.round(forecast.low)}°`;
    });

}

function formatLocalTime(timestamp, timezoneOffset){
    const localDate = new Date((timestamp + timezoneOffset) * 1000);
    return localDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

function formatVisibility(value, units){
    if(units === "metric"){
        return `${(value / 1000).toFixed(1)} km`;
    }
    return `${Math.round(value * 0.000621371)} mi`;
}

function getWeatherIcon(condition){
    const normalized = String(condition).toLowerCase();

    if (normalized.includes("thunder") || normalized.includes("storm")) {
        return "⛈️";
    }

    switch(normalized){

        case "rain":
        case "drizzle":
            return "🌧️";

        case "snow":
            return "❄️";

        case "clouds":
            return "☁️";

        case "clear":
            return "☀️";

        default:
            return "🌤️";

    }

}

function renderPackingSuggestions(condition, tempCelsius, humidity){

    const packingRules = [
        { match: (context) => ["Rain", "Drizzle", "Thunderstorm"].includes(context.condition), text: "☔ Pack an umbrella!" },
        { match: (context) => context.tempCelsius < 10, text: "🧥 Heavy coat" },
        { match: (context) => context.tempCelsius < 10, text: "🧤 Gloves" },
        { match: (context) => context.tempCelsius > 30, text: "🩳 Light clothing" },
        { match: (context) => context.tempCelsius > 30, text: "🧴 Sunscreen" },
        { match: (context) => context.humidity > 70, text: "Breathable fabrics recommended" },
        { match: (context) => context.condition === "Snow", text: "🥾 Waterproof boots" }
    ];

    const suggestions = packingRules
        .filter((rule) => rule.match({ condition, tempCelsius, humidity }))
        .map((rule) => rule.text);

    const packingList = document.getElementById("packingList");
    packingList.innerHTML = "";

    if(suggestions.length === 0){

        packingList.innerHTML = "<li>No special packing needs right now.</li>";
        return;

    }

    suggestions.forEach((suggestion) => {

        const item = document.createElement("li");
        item.innerText = suggestion;
        packingList.appendChild(item);

    });

}

function convertTemperature(value, fromUnits, toUnits){

    if(fromUnits === toUnits){

        return value;

    }

    if(fromUnits === "metric"){

        return (value * 9 / 5) + 32;

    }

    return (value - 32) * 5 / 9;

}

function convertSpeed(value, fromUnits, toUnits){

    if(fromUnits === toUnits){

        return value;

    }

    if(fromUnits === "metric"){

        return value / 1.60934;

    }

    return value * 1.60934;

}

function showError(message){

    errorMessage.innerText = message;

}

function clearError(){

    errorMessage.innerText = "";

}

function changeTheme(condition,temp){

    const root=document.documentElement;

    if(condition==="Clear" && temp>=30){

        root.style.setProperty(
            "--bg-color",
            "linear-gradient(135deg,#ff9a3c,#ffd54f)"
        );

        root.style.setProperty(
            "--accent-color",
            "#ff9800"
        );

    }

    else if(condition==="Rain"){

        root.style.setProperty(
            "--bg-color",
            "linear-gradient(135deg,#4b79a1,#283e51)"
        );

        root.style.setProperty(
            "--accent-color",
            "#3498db"
        );

    }

    else if(condition==="Snow"){

        root.style.setProperty(
            "--bg-color",
            "linear-gradient(135deg,#dfe9f3,#ffffff)"
        );

        root.style.setProperty(
            "--accent-color",
            "#8ec5fc"
        );

    }

    else if(condition==="Clouds"){

        root.style.setProperty(
            "--bg-color",
            "linear-gradient(135deg,#757f9a,#d7dde8)"
        );

        root.style.setProperty(
            "--accent-color",
            "#7f8c8d"
        );

    }

    else{

        root.style.setProperty(
            "--bg-color",
            "linear-gradient(135deg,#56ccf2,#2f80ed)"
        );

        root.style.setProperty(
            "--accent-color",
            "#2f80ed"
        );

    }

}