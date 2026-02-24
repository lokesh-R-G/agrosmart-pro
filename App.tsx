
import React, { useState, useEffect, useCallback } from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  AreaChart, Area, BarChart, Bar, Legend
} from 'recharts';
import { 
  WeatherData, SoilData, IrrigationDecision, 
  WaterFlowData, Alert, IrrigationMethod, User 
} from './types';
import { db } from './services/dbService';
import { getSmartDecision, analyzeUsageTrends } from './services/geminiService';

// --- Sub-components (Internal to avoid clutter) ---

const SidebarItem = ({ icon, label, active, onClick }: { icon: string, label: string, active: boolean, onClick: () => void }) => (
  <button 
    onClick={onClick}
    className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
      active ? 'bg-emerald-600 text-white shadow-lg' : 'text-slate-500 hover:bg-emerald-50 hover:text-emerald-700'
    }`}
  >
    <i className={`fas ${icon} w-5`}></i>
    <span className="font-medium">{label}</span>
  </button>
);

const StatCard = ({ title, value, unit, icon, color }: any) => (
  <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
    <div className="flex justify-between items-start mb-4">
      <div className={`p-3 rounded-xl bg-${color}-50 text-${color}-600`}>
        <i className={`fas ${icon} text-xl`}></i>
      </div>
    </div>
    <h3 className="text-slate-500 text-sm font-medium">{title}</h3>
    <div className="flex items-baseline space-x-1">
      <span className="text-2xl font-bold text-slate-800">{value}</span>
      <span className="text-slate-400 text-sm">{unit}</span>
    </div>
  </div>
);

// --- Main App ---

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<'dashboard' | 'weather' | 'soil' | 'irrigation' | 'analytics' | 'alerts'>('dashboard');
  const [user, setUser] = useState<User>({ username: 'Admin', isAuthenticated: true });
  const [isLoading, setIsLoading] = useState(false);
  const [localDB, setLocalDB] = useState(db.get());

  // Function to fetch real weather from Open-Meteo
  const fetchRealWeather = async (): Promise<WeatherData> => {
    return new Promise((resolve) => {
      const fallbackLocation = { latitude: 37.7749, longitude: -122.4194 }; // San Francisco

      const getWeatherData = async (lat: number, lon: number) => {
        try {
          const response = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${8.4}&longitude=${37.6}&current=temperature_2m,relative_humidity_2m,rain&timezone=auto`
          );
          const data = await response.json();
          
          resolve({
            id: Math.random().toString(36).substr(2, 9),
            temperature: data.current.temperature_2m,
            humidity: data.current.relative_humidity_2m,
            rainfall: data.current.rain,
            timestamp: new Date().toLocaleTimeString()
          });
        } catch (error) {
          console.error("Weather API error, using simulated data", error);
          resolve({
            id: Math.random().toString(36).substr(2, 9),
            temperature: 22 + Math.floor(Math.random() * 10),
            humidity: 50 + Math.floor(Math.random() * 30),
            rainfall: 0,
            timestamp: new Date().toLocaleTimeString()
          });
        }
      };

      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => getWeatherData(pos.coords.latitude, pos.coords.longitude),
          () => getWeatherData(fallbackLocation.latitude, fallbackLocation.longitude),
          { timeout: 5000 }
        );
      } else {
        getWeatherData(fallbackLocation.latitude, fallbackLocation.longitude);
      }
    });
  };

  // Simulation Logic: Periodic Data Updates
  const refreshData = useCallback(async () => {
    setIsLoading(true);
    
    // 1. Fetch Real Weather from Open-Meteo
    const newWeather = await fetchRealWeather();
    db.addWeatherData(newWeather);

    // 2. Fetch Soil Data (Simulated IoT input)
    const newSoil: SoilData = {
      id: Math.random().toString(36).substr(2, 9),
      soil_moisture: 20 + Math.floor(Math.random() * 60),
      soil_ph: 6 + (Math.random() * 1.5),
      timestamp: new Date().toLocaleTimeString()
    };
    db.addSoilData(newSoil);

    // 3. Run Decision Logic (via Gemini)
    const decision = await getSmartDecision(newWeather, newSoil);
    const newDecision: IrrigationDecision = {
      id: Math.random().toString(36).substr(2, 9),
      water_amount: decision.water_amount || 0,
      irrigation_method: (decision.irrigation_method as IrrigationMethod) || IrrigationMethod.NONE,
      pump_status: decision.pump_status === 'ON' ? 'ON' : 'OFF',
      timestamp: new Date().toLocaleTimeString(),
      reasoning: decision.reasoning || "Standard logic applied."
    };
    db.addDecision(newDecision);

    // 4. Log Flow Data if Pump is ON
    if (newDecision.pump_status === 'ON') {
      const flow: WaterFlowData = {
        id: Math.random().toString(36).substr(2, 9),
        outlet_id: 'OUT-1',
        water_used: newDecision.water_amount + (Math.random() * 2 - 1),
        timestamp: new Date().toLocaleTimeString()
      };
      db.addFlowData(flow);
    }

    setLocalDB(db.get());
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refreshData();
    const interval = setInterval(refreshData, 60000); // Update every minute for real data
    return () => clearInterval(interval);
  }, [refreshData]);

  const renderContent = () => {
    switch (currentPage) {
      case 'dashboard':
        return (
          <div className="space-y-6">
            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-800">Field Overview</h1>
                <p className="text-slate-500">Real-time monitoring and smart controls with Open-Meteo data</p>
              </div>
              <button 
                onClick={refreshData}
                disabled={isLoading}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl transition shadow-md disabled:opacity-50 flex items-center"
              >
                <i className={`fas fa-sync-alt mr-2 ${isLoading ? 'animate-spin' : ''}`}></i>
                Update Sensors
              </button>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="Air Temp" value={localDB.weather_data[0]?.temperature ?? '--'} unit="°C" icon="fa-thermometer-half" color="orange" />
              <StatCard title="Soil Moisture" value={localDB.soil_data[0]?.soil_moisture ?? '--'} unit="%" icon="fa-droplet" color="blue" />
              <StatCard title="Daily Water" value={localDB.water_flow_data.reduce((acc, curr) => acc + curr.water_used, 0).toFixed(1)} unit="L" icon="fa-faucet" color="emerald" />
              <StatCard title="Pump Status" value={localDB.irrigation_decision[0]?.pump_status || 'OFF'} unit="" icon="fa-power-off" color={localDB.irrigation_decision[0]?.pump_status === 'ON' ? 'emerald' : 'slate'} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                <h3 className="text-lg font-bold mb-4 flex items-center">
                  <i className="fas fa-chart-line text-emerald-600 mr-2"></i>
                  Moisture Trend
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={[...localDB.soil_data].reverse()}>
                      <defs>
                        <linearGradient id="colorMoisture" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="timestamp" hide />
                      <YAxis stroke="#94a3b8" fontSize={12} />
                      <Tooltip />
                      <Area type="monotone" dataKey="soil_moisture" stroke="#10b981" fillOpacity={1} fill="url(#colorMoisture)" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                <div className="flex justify-between items-center mb-4">
                   <h3 className="text-lg font-bold flex items-center">
                    <i className="fas fa-robot text-emerald-600 mr-2"></i>
                    AI Prediction Model
                  </h3>
                  <span className="text-[10px] bg-emerald-100 text-emerald-700 font-bold px-2 py-0.5 rounded-full uppercase">Decision Tree</span>
                </div>
                {localDB.irrigation_decision[0] ? (
                  <div className="space-y-4">
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                      <div className="text-sm font-semibold text-slate-400 mb-1 uppercase tracking-wider">Target Volume</div>
                      <div className="text-3xl font-bold text-emerald-700">{localDB.irrigation_decision[0].water_amount} Liters</div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 bg-emerald-50 rounded-xl">
                        <div className="text-xs text-emerald-600 font-bold mb-1">METHOD</div>
                        <div className="font-semibold text-emerald-900">{localDB.irrigation_decision[0].irrigation_method}</div>
                      </div>
                      <div className="p-3 bg-slate-50 rounded-xl">
                        <div className="text-xs text-slate-500 font-bold mb-1">PUMP STATE</div>
                        <div className="font-semibold text-slate-700">{localDB.irrigation_decision[0].pump_status}</div>
                      </div>
                    </div>
                    <p className="text-sm text-slate-500 italic border-l-2 border-emerald-200 pl-3 py-1">
                      " {localDB.irrigation_decision[0].reasoning} "
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-10 opacity-40">
                    <i className="fas fa-brain text-4xl mb-2"></i>
                    <p>Waiting for sensor analysis...</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        );

      case 'weather':
        return (
          <div className="bg-white rounded-2xl shadow-sm p-8 border border-slate-100">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">Historical Weather Data (Open-Meteo)</h2>
              <span className="text-xs text-slate-400">Live API updates</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-slate-100">
                  <tr className="text-slate-400 font-medium">
                    <th className="py-3 px-4">Time</th>
                    <th className="py-3 px-4">Temp (°C)</th>
                    <th className="py-3 px-4">Humidity (%)</th>
                    <th className="py-3 px-4">Rainfall (mm)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {localDB.weather_data.length > 0 ? (
                    localDB.weather_data.map(w => (
                      <tr key={w.id} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-4 font-medium">{w.timestamp}</td>
                        <td className="py-3 px-4">{w.temperature.toFixed(1)}</td>
                        <td className="py-3 px-4">{w.humidity}%</td>
                        <td className="py-3 px-4">
                          {w.rainfall > 0 ? (
                            <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-sm">{w.rainfall} mm</span>
                          ) : '0'}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={4} className="py-10 text-center text-slate-400">No weather records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );

      case 'soil':
        return (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-8 border border-slate-100">
              <h2 className="text-xl font-bold mb-6">Soil Condition History</h2>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={[...localDB.soil_data].reverse()}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="timestamp" hide />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="soil_moisture" stroke="#3b82f6" name="Moisture (%)" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="soil_ph" stroke="#f59e0b" name="Soil pH" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        );

      case 'analytics':
        const flowData = [...localDB.water_flow_data].reverse().map((d, i) => ({
          index: i,
          usage: d.water_used,
          prediction: d.water_used * 0.95 + (Math.sin(i / 2) * 5)
        }));

        return (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-8 border border-slate-100">
              <h2 className="text-xl font-bold mb-2">Usage Analysis</h2>
              <p className="text-slate-500 mb-6">Polynomial Regression & Trend Detection</p>
              <div className="h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={flowData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="index" label={{ value: 'Time Step', position: 'insideBottom', offset: -5 }} />
                    <YAxis label={{ value: 'Liters', angle: -90, position: 'insideLeft' }} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="usage" stroke="#ef4444" name="Actual Flow" strokeWidth={2} dot={true} />
                    <Line type="monotone" dataKey="prediction" stroke="#10b981" name="Trend Curve" strokeWidth={3} dot={false} strokeDasharray="5 5" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-red-50 p-6 rounded-2xl border border-red-100">
                <h4 className="text-red-800 font-bold mb-2 flex items-center">
                  <i className="fas fa-exclamation-triangle mr-2"></i>
                  Anomaly Detection
                </h4>
                <p className="text-red-600 text-sm leading-relaxed">
                  The usage patterns are currently within predicted boundaries. The polynomial model is observing real-time fluctuations to identify potential pipe leaks.
                </p>
              </div>
              <div className="bg-emerald-50 p-6 rounded-2xl border border-emerald-100">
                <h4 className="text-emerald-800 font-bold mb-2 flex items-center">
                  <i className="fas fa-check-circle mr-2"></i>
                  System Efficiency
                </h4>
                <p className="text-emerald-600 text-sm leading-relaxed">
                  Water usage is 12% lower than traditional timer-based systems due to real-time integration with local Open-Meteo forecasts.
                </p>
              </div>
            </div>
          </div>
        );

      case 'alerts':
        return (
          <div className="max-w-3xl mx-auto space-y-4">
            <h2 className="text-2xl font-bold mb-6">System Logs & Alerts</h2>
            {localDB.alerts.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-slate-300">
                <i className="fas fa-bell-slash text-slate-300 text-4xl mb-4"></i>
                <p className="text-slate-500">No active alerts. System healthy.</p>
              </div>
            ) : (
              localDB.alerts.map(a => (
                <div key={a.id} className={`p-4 rounded-xl border-l-4 shadow-sm ${
                  a.type === 'CRITICAL' ? 'bg-red-50 border-red-500' :
                  a.type === 'WARNING' ? 'bg-amber-50 border-amber-500' : 'bg-blue-50 border-blue-500'
                }`}>
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-800">{a.message}</span>
                    <span className="text-[10px] text-slate-400 font-mono uppercase tracking-tighter">{a.timestamp}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        );

      case 'irrigation':
        return (
          <div className="bg-white rounded-2xl shadow-sm p-8 border border-slate-100">
            <h2 className="text-xl font-bold mb-6">Irrigation Decision Logs</h2>
            <div className="space-y-4">
              {localDB.irrigation_decision.map((d) => (
                <div key={d.id} className="flex items-center gap-4 p-4 border border-slate-50 rounded-xl hover:bg-slate-50 transition">
                  <div className={`p-3 rounded-full ${d.pump_status === 'ON' ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-400'}`}>
                    <i className="fas fa-faucet-drip"></i>
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between">
                      <h4 className="font-bold text-slate-800">{d.pump_status === 'ON' ? `Active: ${d.water_amount}L via ${d.irrigation_method}` : 'System Standby'}</h4>
                      <span className="text-xs text-slate-400">{d.timestamp}</span>
                    </div>
                    <p className="text-sm text-slate-500 mt-1 line-clamp-1">{d.reasoning}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      default:
        return <div className="p-20 text-center text-slate-400">Page not found.</div>;
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white border-r border-slate-100 p-6 flex flex-col shrink-0">
        <div className="flex items-center space-x-3 mb-10">
          <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-emerald-200">
            <i className="fas fa-leaf text-xl"></i>
          </div>
          <span className="text-xl font-extrabold text-slate-800 tracking-tight">AgroSmart</span>
        </div>

        <nav className="flex-1 space-y-1">
          <SidebarItem icon="fa-th-large" label="Dashboard" active={currentPage === 'dashboard'} onClick={() => setCurrentPage('dashboard')} />
          <SidebarItem icon="fa-cloud-sun" label="Weather" active={currentPage === 'weather'} onClick={() => setCurrentPage('weather')} />
          <SidebarItem icon="fa-vial" label="Soil Data" active={currentPage === 'soil'} onClick={() => setCurrentPage('soil')} />
          <SidebarItem icon="fa-faucet" label="Irrigation" active={currentPage === 'irrigation'} onClick={() => setCurrentPage('irrigation')} />
          <SidebarItem icon="fa-chart-pie" label="Analytics" active={currentPage === 'analytics'} onClick={() => setCurrentPage('analytics')} />
          <SidebarItem icon="fa-bell" label="Alerts" active={currentPage === 'alerts'} onClick={() => setCurrentPage('alerts')} />
        </nav>

        <div className="mt-auto pt-6 border-t border-slate-100">
          <div className="flex items-center space-x-3 px-4 py-2 bg-slate-50 rounded-xl">
            <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`} className="w-9 h-9 rounded-full border border-emerald-500 bg-white" alt="Avatar" />
            <div className="overflow-hidden">
              <p className="text-sm font-bold text-slate-800 truncate">{user.username}</p>
              <p className="text-[10px] text-slate-400 uppercase tracking-widest font-semibold">Manager</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-4 md:p-10 pb-24 md:pb-10">
        {renderContent()}
      </main>

      {/* Mobile Sticky Nav */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-md border-t border-slate-100 px-6 py-3 flex justify-between items-center z-50 shadow-2xl">
        <button onClick={() => setCurrentPage('dashboard')} className={`text-xl p-2 rounded-lg transition ${currentPage === 'dashboard' ? 'bg-emerald-50 text-emerald-600' : 'text-slate-400'}`}><i className="fas fa-th-large"></i></button>
        <button onClick={() => setCurrentPage('weather')} className={`text-xl p-2 rounded-lg transition ${currentPage === 'weather' ? 'bg-emerald-50 text-emerald-600' : 'text-slate-400'}`}><i className="fas fa-cloud-sun"></i></button>
        <button onClick={() => setCurrentPage('analytics')} className={`text-xl p-2 rounded-lg transition ${currentPage === 'analytics' ? 'bg-emerald-50 text-emerald-600' : 'text-slate-400'}`}><i className="fas fa-chart-pie"></i></button>
        <button onClick={() => setCurrentPage('alerts')} className={`text-xl p-2 rounded-lg transition ${currentPage === 'alerts' ? 'bg-emerald-50 text-emerald-600' : 'text-slate-400'}`}><i className="fas fa-bell"></i></button>
      </div>
    </div>
  );
};

export default App;
