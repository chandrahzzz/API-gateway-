import { useState, useEffect } from "react";
import api from "../lib/api.js";
import { RefreshCw, Filter } from "lucide-react";

function statusColor(code) {
  if (!code) return "text-muted";
  if (code < 300) return "text-accent";
  if (code < 400) return "text-yellow-400";
  if (code < 500) return "text-orange-400";
  return "text-danger";
}

function methodBadge(method) {
  const colors = { GET: "text-accent", POST: "text-blue-400", PUT: "text-yellow-400", PATCH: "text-orange-400", DELETE: "text-danger" };
  return colors[method] || "text-muted";
}

export default function Logs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState("");
  const [limit, setLimit] = useState(100);

  const fetchLogs = async (currentStatus, currentLimit) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: currentLimit });
      if (currentStatus) params.append("status_code", currentStatus);
      const { data } = await api.get(`/analytics/logs?${params}`);
      setLogs(data);
    } finally {
      setLoading(false);
    }
  };

  // Auto-fetch whenever status or limit changes
  useEffect(() => {
    fetchLogs(status, limit);
  }, [status, limit]);

  const handleStatusChange = (e) => {
    setStatus(e.target.value);
  };

  const handleLimitChange = (e) => {
    setLimit(Number(e.target.value));
  };

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-text">REQUEST LOGS</h1>
          <p className="text-muted mono text-xs mt-0.5">
            {logs.length} entries
            {status && <span className="ml-2 text-accent">· filtered: {status}</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Filter size={12} className="text-muted" />
          <select
            className="px-2 py-1 text-xs w-36"
            value={status}
            onChange={handleStatusChange}
          >
            <option value="">ALL STATUS</option>
            <option value="200">200 OK</option>
            <option value="429">429 RATE LIMITED</option>
            <option value="500">500 ERROR</option>
            <option value="502">502 BAD GATEWAY</option>
          </select>
          <select
            className="px-2 py-1 text-xs w-28"
            value={limit}
            onChange={handleLimitChange}
          >
            <option value={50}>50 rows</option>
            <option value={100}>100 rows</option>
            <option value={500}>500 rows</option>
          </select>
          <button
            onClick={() => fetchLogs(status, limit)}
            className="btn-ghost flex items-center gap-2 py-1 px-3"
          >
            <RefreshCw size={11} /> FETCH
          </button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-surface/50">
                {["TIME", "METHOD", "PATH", "STATUS", "LATENCY", "IP", "FLAGS"].map((h) => (
                  <th key={h} className="text-left px-3 py-2 mono text-muted font-normal whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="text-center py-8 text-muted mono">LOADING...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-8 text-muted mono">
                  {status ? `NO LOGS WITH STATUS ${status}` : "NO LOGS YET"}
                </td></tr>
              ) : logs.map((log) => (
                <tr key={log.id} className="border-b border-border/30 hover:bg-surface/40 transition-colors">
                  <td className="px-3 py-2 mono text-muted whitespace-nowrap">
                    {log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : "—"}
                  </td>
                  <td className={`px-3 py-2 mono font-bold ${methodBadge(log.method)}`}>{log.method}</td>
                  <td className="px-3 py-2 mono text-text max-w-xs truncate" title={log.path}>{log.path}</td>
                  <td className={`px-3 py-2 mono font-bold ${statusColor(log.status_code)}`}>{log.status_code}</td>
                  <td className="px-3 py-2 mono text-muted">
                    {log.latency_ms != null ? `${log.latency_ms.toFixed(1)}ms` : "—"}
                  </td>
                  <td className="px-3 py-2 mono text-muted">{log.client_ip}</td>
                  <td className="px-3 py-2">
                    {log.rate_limited && <span className="badge-yellow">RATE LIMITED</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
