
import { GoogleGenAI, Type } from "@google/genai";
import { WeatherData, SoilData, IrrigationDecision, IrrigationMethod } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const getSmartDecision = async (
  weather: WeatherData,
  soil: SoilData
): Promise<Partial<IrrigationDecision>> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Current Conditions:
        Temp: ${weather.temperature}°C,
        Rain: ${weather.rainfall}mm,
        Soil Moisture: ${soil.soil_moisture}%,
        Soil pH: ${soil.soil_ph}.
        Decide water_amount (liters), irrigation_method (DRIP/SPRINKLER/NONE), and pump_status (ON/OFF).
        Logic: No water if rain > 5mm. If moisture < 30%, use high water. If temp > 30°C use SPRINKLER.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            water_amount: { type: Type.NUMBER },
            irrigation_method: { type: Type.STRING },
            pump_status: { type: Type.STRING },
            reasoning: { type: Type.STRING }
          },
          required: ["water_amount", "irrigation_method", "pump_status", "reasoning"]
        }
      }
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("Gemini Decision Error:", error);
    // Fallback logic (Core logic from prompt)
    let amount = 0;
    let method = IrrigationMethod.NONE;
    let status: 'ON' | 'OFF' = 'OFF';

    if (weather.rainfall < 5) {
      if (soil.soil_moisture < 40) {
        status = 'ON';
        if (weather.temperature > 30) {
          method = IrrigationMethod.SPRINKLER;
          amount = 50;
        } else {
          method = IrrigationMethod.DRIP;
          amount = 30;
        }
      } else if (soil.soil_moisture < 60) {
        status = 'ON';
        method = IrrigationMethod.DRIP;
        amount = 15;
      }
    }

    return {
      water_amount: amount,
      irrigation_method: method,
      pump_status: status,
      reasoning: "Fallback rule-based engine used."
    };
  }
};

export const analyzeUsageTrends = async (usageData: any[]): Promise<string[]> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analyze this water usage data for leaks or over-irrigation: ${JSON.stringify(usageData)}. Return a list of alerts if any issues found.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: { type: Type.STRING }
        }
      }
    });
    return JSON.parse(response.text);
  } catch {
    return [];
  }
};
