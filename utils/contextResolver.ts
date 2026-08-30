// utils/contextResolver.ts

export interface SoilData {
  ph?: number;
  nitrogenStatus?: 'Low' | 'Medium' | 'High' | string;
  phosphorusStatus?: 'Low' | 'Medium' | 'High' | string;
  potassiumStatus?: 'Low' | 'Medium' | 'High' | string;
  soilType?: string;
  organicCarbon?: string;
}

export interface FullAgriContext {
  district: string;
  latitude?: number;
  longitude?: number;
  weather?: {
    tempC: number;
    humidity: number;
    condition: string;
    rainForecast: boolean;
  };
  soilProfile?: SoilData;
}

export interface FarmerContext {
  latitude?: number;
  longitude?: number;
  district: string;
  soilData?: {
    ph: number;
    nitrogen: string;
    phosphorus: string;
    potassium: string;
    organicCarbon?: string;
  };
  weather?: {
    tempC: number;
    humidity: number;
    condition: string;
    rainForecast: boolean;
  };
}

// 1. Fetch live GPS coordinates with automatic fallback
export const getFarmerLocation = (): Promise<{ lat?: number; lon?: number; district: string }> => {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      resolve({ district: "Shivamogga" }); // Default fallback district
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          district: "Shivamogga", // Default fallback district if not geocoded
        });
      },
      (err) => {
        console.warn("GPS permission denied or timed out. Falling back to default district profile.", err);
        resolve({ district: "Shivamogga" });
      },
      { timeout: 6000 }
    );
  });
};

// 2. Fetch live local weather (Open-Meteo free API - no key required)
export const fetchLocalWeather = async (lat = 13.9299, lon = 75.5681) => {
  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=relativehumidity_2m,precipitation_probability`
    );
    if (!res.ok) throw new Error("Weather fetch failed");
    const data = await res.json();
    
    return {
      tempC: data.current_weather?.temperature ?? 28,
      humidity: data.hourly?.relativehumidity_2m?.[0] || 75,
      condition: (data.current_weather?.weathercode ?? 0) > 50 ? "Rainy" : "Clear/Cloudy",
      rainForecast: (data.hourly?.precipitation_probability?.[0] || 0) > 40,
    };
  } catch (err) {
    console.warn("Could not fetch live weather, using seasonal defaults:", err);
    return { tempC: 28, humidity: 80, condition: "Moderate", rainForecast: false };
  }
};

export const resolveFarmerContext = async (profileFallbackDistrict = "Shivamogga"): Promise<FarmerContext> => {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && "geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          const weather = await fetchLocalWeather(latitude, longitude);
          resolve({
            latitude,
            longitude,
            district: profileFallbackDistrict,
            weather,
          });
        },
        (error) => {
          console.warn("GPS access denied or timed out. Falling back to profile context.", error);
          resolve({ district: profileFallbackDistrict });
        },
        { timeout: 5000 }
      );
    } else {
      resolve({ district: profileFallbackDistrict });
    }
  });
};

export default resolveFarmerContext;
