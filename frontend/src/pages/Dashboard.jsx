import { useState, useEffect } from "react";
import { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, Cell } from "recharts";
import api from "../lib/api.js";
import { Activity, Zap, Shield, AlertTriangle, RefreshCw } from "lucide-react";

function StatCard({ label, value, sub, accent, icon: Icon }) {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between mb-2">
        <span className="mono text-xs text-muted">{label}</span>
        <Icon size={14} className={accent ? "text-accent" : "text-muted"} />
      </div>
      <div className={`text-3xl font-bold mono ${accent || "text-text"}`}>{value}</div>
      {sub && <div className="text-muted mono text-xs mt-1">{sub}</div>}
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="card p-2 text-xs mono border-accent/20">
      <div className="text-muted mb-1">{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ color: p.color }}>{p.dataKey}: {p.value}</div>
      ))}
    </div>
  );
};

export default function Dashboard() {
  const [overview, setOverview] = useState(null);
  const [timeseries, setTimeseries] = useState([]);
  const [byService, setByService] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [ov, ts, bs] = await Promise.all([
        api.get("/analytics/overview"),
        api.get("/analytics/timeseries?hours=24"),
        api.get("/analytics/by-service"),
      ]);
      setOverview(ov.data);
      setTimeseries(ts.data.map((d) => ({
        ...d,
        hour: new Date(d.hour).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      })));
      setByService(bs.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, 15000);
    return () => clearInterval(id);
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64 mono text-muted text-sm">
      LOADING TELEMETRY...
    </div>
  );

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-text">SYSTEM OVERVIEW</h1>
          <p className="text-muted mono text-xs mt-0.5">Last 24 hours · auto-refresh 15s</p>
        </div>
        <button onClick={fetchData} className="btn-ghost flex items-center gap-2">
          <RefreshCw size={12} /> REFRESH
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="TOTAL REQUESTS" value={(overview?.total_requests_24h || 0).toLocaleString()} icon={Activity} accent="text-accent" />
        <StatCard label="AVG LATENCY" value={`${overview?.avg_latency_ms || 0}ms`} icon={Zap} accent="text-yellow-400" />
        <StatCard label="ERROR RATE" value={`${overview?.error_rate || 0}%`} icon={AlertTriangle} accent={overview?.error_rate > 5 ? "text-danger" : "text-muted"} />
        <StatCard label="RATE LIMITED" value={(overview?.rate_limited_24h || 0).toLocaleString()} icon={Shield} accent="text-orange-400" />
      </div>

      {/* Request Volume Chart */}
      <div className="card p-4">
        <div className="mono text-xs text-muted mb-4">REQUEST VOLUME (24H)</div>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={timeseries}>
            <defs>
              <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#00ff9d" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#00ff9d" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gErrors" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ff4757" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#ff4757" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
            <XAxis dataKey="hour" stroke="#7d8590" tick={{ fontSize: 10, fontFamily: "JetBrains Mono" }} />
            <YAxis stroke="#7d8590" tick={{ fontSize: 10, fontFamily: "JetBrains Mono" }} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="total" stroke="#00ff9d" fill="url(#gTotal)" strokeWidth={2} />
            <Area type="monotone" dataKey="errors" stroke="#ff4757" fill="url(#gErrors)" strokeWidth={1.5} />
            <Area type="monotone" dataKey="rate_limited" stroke="#f7b731" fill="none" strokeWidth={1} strokeDasharray="4 2" />
          </AreaChart>
        </ResponsiveContainer>
        <div className="flex gap-4 mt-2 mono text-xs">
          <span className="text-accent">── Total</span>
          <span className="text-danger">── Errors</span>
          <span className="text-warn">-- Rate Limited</span>
        </div>
      </div>

      {/* Latency + By Service */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-4">
          <div className="mono text-xs text-muted mb-4">AVG LATENCY (ms)</div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={timeseries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
              <XAxis dataKey="hour" stroke="#7d8590" tick={{ fontSize: 10, fontFamily: "JetBrains Mono" }} />
              <YAxis stroke="#7d8590" tick={{ fontSize: 10, fontFamily: "JetBrains Mono" }} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="avg_latency" stroke="#f7b731" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-4">
          <div className="mono text-xs text-muted mb-4">REQUESTS BY SERVICE (24H)</div>
          {byService.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-muted mono text-xs">
              NO DATA — ADD A SERVICE
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={byService} barGap={4}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
                  <XAxis dataKey="service" stroke="#7d8590" tick={{ fontSize: 9, fontFamily: "JetBrains Mono" }} />
                  <YAxis stroke="#7d8590" tick={{ fontSize: 10, fontFamily: "JetBrains Mono" }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: "10px", fontFamily: "JetBrains Mono", color: "#7d8590" }} />
                  <Bar dataKey="requests" fill="#00ff9d" opacity={0.85} radius={[2,2,0,0]} name="requests" />
                  <Bar dataKey="rate_limited" fill="#f7b731" opacity={0.85} radius={[2,2,0,0]} name="rate_limited" />
                  <Bar dataKey="errors" fill="#ff4757" opacity={0.85} radius={[2,2,0,0]} name="errors" />
                </BarChart>
              </ResponsiveContainer>
              {/* Per-service breakdown table */}
              <div className="mt-4 border border-border rounded overflow-hidden">
                <table className="w-full mono text-xs">
                  <thead>
                    <tr className="bg-surface border-b border-border">
                      <th className="text-left px-3 py-2 text-muted">SERVICE</th>
                      <th className="text-right px-3 py-2 text-muted">REQUESTS</th>
                      <th className="text-right px-3 py-2 text-muted">RATE LIMITED</th>
                      <th className="text-right px-3 py-2 text-muted">ERRORS</th>
                      <th className="text-right px-3 py-2 text-muted">AVG LATENCY</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byService.map((s, i) => (
                      <tr key={i} className="border-b border-border last:border-0 hover:bg-surface/50">
                        <td className="px-3 py-2 text-accent">{s.service}</td>
                        <td className="px-3 py-2 text-right text-text">{s.requests}</td>
                        <td className="px-3 py-2 text-right text-warn">{s.rate_limited ?? 0}</td>
                        <td className="px-3 py-2 text-right text-danger">{s.errors}</td>
                        <td className="px-3 py-2 text-right text-muted">{s.avg_latency ?? 0}ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
