
import { WeatherData, SoilData, IrrigationDecision, WaterFlowData, Alert } from "../types";

const DB_KEY = 'agro_smart_db';

interface DB {
  weather_data: WeatherData[];
  soil_data: SoilData[];
  irrigation_decision: IrrigationDecision[];
  water_flow_data: WaterFlowData[];
  alerts: Alert[];
}

const initializeDB = (): DB => {
  const stored = localStorage.getItem(DB_KEY);
  if (stored) return JSON.parse(stored);
  
  return {
    weather_data: [],
    soil_data: [],
    irrigation_decision: [],
    water_flow_data: [],
    alerts: []
  };
};

export const db = {
  get: (): DB => initializeDB(),
  save: (data: DB) => localStorage.setItem(DB_KEY, JSON.stringify(data)),
  
  addWeatherData: (data: WeatherData) => {
    const state = initializeDB();
    state.weather_data.unshift(data);
    db.save(state);
  },
  
  addSoilData: (data: SoilData) => {
    const state = initializeDB();
    state.soil_data.unshift(data);
    db.save(state);
  },
  
  addDecision: (data: IrrigationDecision) => {
    const state = initializeDB();
    state.irrigation_decision.unshift(data);
    db.save(state);
  },
  
  addFlowData: (data: WaterFlowData) => {
    const state = initializeDB();
    state.water_flow_data.unshift(data);
    db.save(state);
  },
  
  addAlert: (alert: Alert) => {
    const state = initializeDB();
    state.alerts.unshift(alert);
    db.save(state);
  }
};
