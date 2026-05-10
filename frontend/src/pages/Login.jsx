import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.jsx";
import { Terminal, Lock, Wifi } from "lucide-react";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.detail || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-void grid-bg flex items-center justify-center scanline">
      {/* Corner decorations */}
      <div className="fixed top-4 left-4 text-accent/30 mono text-xs">SYS:GATEWAY_v1.0</div>
      <div className="fixed top-4 right-4 flex items-center gap-2 text-accent/30 mono text-xs">
        <Wifi size={12} className="animate-pulse" /> ONLINE
      </div>

      <div className="w-full max-w-sm mx-4">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 border border-accent/30 rounded-lg mb-4 bg-accent/5">
            <Terminal size={28} className="text-accent" />
          </div>
          <h1 className="text-2xl font-bold text-text tracking-tight">API GATEWAY</h1>
          <p className="text-muted mono text-xs mt-1">CONTROL PLANE ACCESS</p>
        </div>

        {/* Panel */}
        <div className="card p-6 glow-accent">
          <div className="flex items-center gap-2 mb-6 pb-4 border-b border-border">
            <Lock size={12} className="text-accent" />
            <span className="mono text-xs text-muted">AUTHENTICATE</span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs text-muted mono mb-1">EMAIL</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm"
                placeholder="admin@gateway.local"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-muted mono mb-1">PASSWORD</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm"
                placeholder="••••••••"
                required
              />
            </div>

            {error && (
              <div className="text-danger mono text-xs bg-red-900/20 border border-red-700/30 rounded p-2">
                ERR: {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary py-3 text-base tracking-widest"
            >
              {loading ? "AUTHENTICATING..." : "LOGIN"}
            </button>
          </form>
        </div>

        <p className="text-center text-muted mono text-xs mt-4">
          Default: admin@gateway.local / admin1234
        </p>
      </div>
    </div>
  );
}
