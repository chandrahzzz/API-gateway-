import { useState, useEffect } from "react";
import api from "../lib/api.js";
import { Plus, Trash2, Server, RefreshCw, CheckCircle, XCircle } from "lucide-react";

function ServiceModal({ onClose, onSaved }) {
  const [form, setForm] = useState({
    name: "", description: "", base_url: "", path_prefix: "",
    rate_limit_per_minute: 60, burst_multiplier: 2.0, adaptive_enabled: true,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post("/services/", { ...form, rate_limit_per_minute: Number(form.rate_limit_per_minute), burst_multiplier: Number(form.burst_multiplier) });
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to create service");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-lg p-6">
        <h2 className="text-text font-bold mb-4 mono">ADD SERVICE</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          {[
            { label: "NAME", key: "name", placeholder: "my-api" },
            { label: "BASE URL", key: "base_url", placeholder: "http://upstream:3000" },
            { label: "PATH PREFIX", key: "path_prefix", placeholder: "my-api" },
            { label: "DESCRIPTION", key: "description", placeholder: "Optional" },
          ].map(({ label, key, placeholder }) => (
            <div key={key}>
              <label className="block text-xs text-muted mono mb-1">{label}</label>
              <input className="w-full px-3 py-2 text-sm" placeholder={placeholder}
                value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </div>
          ))}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-muted mono mb-1">REQ/MIN</label>
              <input type="number" className="w-full px-3 py-2 text-sm" value={form.rate_limit_per_minute}
                onChange={(e) => setForm({ ...form, rate_limit_per_minute: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs text-muted mono mb-1">BURST MULT</label>
              <input type="number" step="0.1" className="w-full px-3 py-2 text-sm" value={form.burst_multiplier}
                onChange={(e) => setForm({ ...form, burst_multiplier: e.target.value })} />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input type="checkbox" id="adaptive" checked={form.adaptive_enabled}
              onChange={(e) => setForm({ ...form, adaptive_enabled: e.target.checked })} className="w-4 h-4" />
            <label htmlFor="adaptive" className="text-xs text-muted mono">ADAPTIVE RATE LIMITING</label>
          </div>
          {error && <div className="text-danger mono text-xs">{error}</div>}
          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? "CREATING..." : "CREATE"}</button>
            <button type="button" onClick={onClose} className="btn-ghost">CANCEL</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Services() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const fetchServices = async () => {
    try {
      const { data } = await api.get("/services/");
      setServices(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchServices(); }, []);

  const deleteService = async (id) => {
    if (!confirm("Delete this service?")) return;
    await api.delete(`/services/${id}`);
    fetchServices();
  };

  const toggleActive = async (svc) => {
    await api.patch(`/services/${svc.id}`, { is_active: !svc.is_active });
    fetchServices();
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-text">UPSTREAM SERVICES</h1>
          <p className="text-muted mono text-xs mt-0.5">{services.length} registered</p>
        </div>
        <div className="flex gap-2">
          <button onClick={fetchServices} className="btn-ghost flex items-center gap-2"><RefreshCw size={12} /> REFRESH</button>
          <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2"><Plus size={14} /> ADD SERVICE</button>
        </div>
      </div>

      {loading ? (
        <div className="text-muted mono text-xs text-center py-12">LOADING...</div>
      ) : services.length === 0 ? (
        <div className="card p-12 text-center">
          <Server size={32} className="text-muted mx-auto mb-3" />
          <p className="text-muted mono text-sm">NO SERVICES REGISTERED</p>
          <p className="text-muted mono text-xs mt-1">Click ADD SERVICE to register your first upstream</p>
        </div>
      ) : (
        <div className="space-y-3">
          {services.map((svc) => (
            <div key={svc.id} className="card p-4 hover:border-accent/20 transition-colors">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${svc.is_active ? "bg-accent animate-pulse-slow" : "bg-muted"}`} />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-text font-semibold">{svc.name}</span>
                      {svc.circuit_open && <span className="badge-red">CIRCUIT OPEN</span>}
                      {svc.adaptive_enabled && <span className="badge-green">ADAPTIVE</span>}
                    </div>
                    <div className="text-muted mono text-xs mt-0.5">{svc.base_url}</div>
                    {svc.description && <div className="text-muted text-xs mt-1">{svc.description}</div>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => toggleActive(svc)} className={`flex items-center gap-1 mono text-xs px-2 py-1 rounded border transition-colors ${svc.is_active ? "border-accent/30 text-accent hover:bg-accent/5" : "border-border text-muted hover:text-text"}`}>
                    {svc.is_active ? <CheckCircle size={10} /> : <XCircle size={10} />}
                    {svc.is_active ? "ACTIVE" : "INACTIVE"}
                  </button>
                  <button onClick={() => deleteService(svc.id)} className="text-muted hover:text-danger p-1 rounded transition-colors">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 mt-3 pt-3 border-t border-border">
                <div className="mono text-xs">
                  <div className="text-muted">PREFIX</div>
                  <div className="text-accent">/{svc.path_prefix}</div>
                </div>
                <div className="mono text-xs">
                  <div className="text-muted">RATE LIMIT</div>
                  <div className="text-text">{svc.rate_limit_per_minute} req/min</div>
                </div>
                <div className="mono text-xs">
                  <div className="text-muted">BURST</div>
                  <div className="text-text">{svc.burst_multiplier}×</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && <ServiceModal onClose={() => setShowModal(false)} onSaved={fetchServices} />}
    </div>
  );
}
