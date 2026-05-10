import { useState, useEffect } from "react";
import api from "../lib/api.js";
import { Plus, Trash2, Key, Copy, Eye, EyeOff } from "lucide-react";

function KeyModal({ services, onClose, onSaved }) {
  const [form, setForm] = useState({ name: "", service_id: "", rate_limit_override: "" });
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState(null);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        name: form.name,
        service_id: form.service_id ? Number(form.service_id) : null,
        rate_limit_override: form.rate_limit_override ? Number(form.rate_limit_override) : null,
      };
      const { data } = await api.post("/api-keys/", payload);
      setCreated(data.raw_key);
      onSaved();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed");
    } finally {
      setLoading(false);
    }
  };

  if (created) return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-md p-6">
        <h2 className="text-text font-bold mb-2 mono">KEY CREATED ✓</h2>
        <p className="text-muted mono text-xs mb-4">Save this key — it won't be shown again.</p>
        <div className="bg-void border border-accent/30 rounded p-3 flex items-center gap-2 mb-4">
          <code className="text-accent mono text-xs break-all flex-1">{created}</code>
          <button onClick={() => navigator.clipboard.writeText(created)} className="text-muted hover:text-accent"><Copy size={12} /></button>
        </div>
        <button onClick={onClose} className="btn-primary w-full">CLOSE</button>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-md p-6">
        <h2 className="text-text font-bold mb-4 mono">CREATE API KEY</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs text-muted mono mb-1">NAME</label>
            <input className="w-full px-3 py-2 text-sm" placeholder="Production key" required
              value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs text-muted mono mb-1">SERVICE (optional — blank = all)</label>
            <select className="w-full px-3 py-2 text-sm" value={form.service_id}
              onChange={(e) => setForm({ ...form, service_id: e.target.value })}>
              <option value="">All services</option>
              {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-muted mono mb-1">RATE LIMIT OVERRIDE (req/min, optional)</label>
            <input type="number" className="w-full px-3 py-2 text-sm" placeholder="Leave blank for service default"
              value={form.rate_limit_override} onChange={(e) => setForm({ ...form, rate_limit_override: e.target.value })} />
          </div>
          {error && <div className="text-danger mono text-xs">{error}</div>}
          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={loading} className="btn-primary flex-1">{loading ? "CREATING..." : "CREATE KEY"}</button>
            <button type="button" onClick={onClose} className="btn-ghost">CANCEL</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function APIKeys() {
  const [keys, setKeys] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const fetchAll = async () => {
    try {
      const [k, s] = await Promise.all([api.get("/api-keys/"), api.get("/services/")]);
      setKeys(k.data);
      setServices(s.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const deleteKey = async (id) => {
    if (!confirm("Revoke this API key?")) return;
    await api.delete(`/api-keys/${id}`);
    fetchAll();
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-text">API KEYS</h1>
          <p className="text-muted mono text-xs mt-0.5">{keys.length} keys</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <Plus size={14} /> CREATE KEY
        </button>
      </div>

      {loading ? (
        <div className="text-muted mono text-xs text-center py-12">LOADING...</div>
      ) : keys.length === 0 ? (
        <div className="card p-12 text-center">
          <Key size={32} className="text-muted mx-auto mb-3" />
          <p className="text-muted mono text-sm">NO API KEYS</p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                {["NAME", "PREFIX", "SERVICE", "RATE LIMIT", "LAST USED", "STATUS", ""].map((h) => (
                  <th key={h} className="text-left px-4 py-3 mono text-xs text-muted font-normal">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k.id} className="border-b border-border/50 hover:bg-surface/50 transition-colors">
                  <td className="px-4 py-3 text-text font-medium">{k.name}</td>
                  <td className="px-4 py-3"><code className="text-accent mono text-xs">{k.key_prefix}…</code></td>
                  <td className="px-4 py-3 text-muted mono text-xs">{k.service_id ? `#${k.service_id}` : "ALL"}</td>
                  <td className="px-4 py-3 text-muted mono text-xs">{k.rate_limit_override ? `${k.rate_limit_override}/min` : "default"}</td>
                  <td className="px-4 py-3 text-muted mono text-xs">{k.last_used_at ? new Date(k.last_used_at).toLocaleDateString() : "—"}</td>
                  <td className="px-4 py-3">
                    <span className={k.is_active ? "badge-green" : "badge-red"}>{k.is_active ? "ACTIVE" : "REVOKED"}</span>
                  </td>
                  <td className="px-4 py-3">
                    <button onClick={() => deleteKey(k.id)} className="text-muted hover:text-danger transition-colors">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && <KeyModal services={services} onClose={() => setShowModal(false)} onSaved={fetchAll} />}
    </div>
  );
}
