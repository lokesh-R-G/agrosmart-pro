
export interface WeatherData {
  id: string;
  temperature: number;
  humidity: number;
  rainfall: number;
  timestamp: string;
}

export interface SoilData {
  id: string;
  soil_moisture: number;
  soil_ph: number;
  timestamp: string;
}

export enum IrrigationMethod {
  DRIP = 'DRIP',
  SPRINKLER = 'SPRINKLER',
  NONE = 'NONE'
}

export interface IrrigationDecision {
  id: string;
  water_amount: number; // liters
  irrigation_method: IrrigationMethod;
  pump_status: 'ON' | 'OFF';
  timestamp: string;
  reasoning: string;
}

export interface WaterFlowData {
  id: string;
  outlet_id: string;
  water_used: number;
  timestamp: string;
}

export interface Alert {
  id: string;
  type: 'INFO' | 'WARNING' | 'CRITICAL';
  message: string;
  timestamp: string;
}

export interface User {
  username: string;
  isAuthenticated: boolean;
}
