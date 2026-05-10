import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.jsx";
import { LayoutDashboard, Server, Key, ScrollText, LogOut, Terminal, Cpu } from "lucide-react";

const navItems = [
  { to: "/dashboard", icon: LayoutDashboard, label: "DASHBOARD" },
  { to: "/services",  icon: Server,          label: "SERVICES" },
  { to: "/api-keys",  icon: Key,             label: "API KEYS" },
  { to: "/logs",      icon: ScrollText,       label: "LOGS" },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate("/login"); };

  return (
    <div className="flex h-screen bg-void overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 flex-shrink-0 flex flex-col bg-panel border-r border-border">
        {/* Logo */}
        <div className="p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-accent/10 border border-accent/30 rounded flex items-center justify-center">
              <Terminal size={14} className="text-accent" />
            </div>
            <div>
              <div className="text-text text-sm font-bold tracking-wide">API GATEWAY</div>
              <div className="text-muted mono text-xs">v1.0.0</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-1">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md mono text-xs transition-all
                 ${isActive
                   ? "bg-accent/10 text-accent border border-accent/20"
                   : "text-muted hover:text-text hover:bg-surface"}`
              }
            >
              <Icon size={14} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* User */}
        <div className="p-3 border-t border-border">
          <div className="flex items-center gap-2 px-3 py-2 mb-1">
            <div className="w-6 h-6 bg-accent/20 rounded-full flex items-center justify-center">
              <Cpu size={10} className="text-accent" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-text text-xs truncate mono">{user?.email}</div>
              {user?.is_admin && <div className="text-accent text-xs mono">ADMIN</div>}
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 text-muted hover:text-danger hover:bg-red-900/10 rounded mono text-xs transition-all"
          >
            <LogOut size={12} /> LOGOUT
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto grid-bg">
        <Outlet />
      </main>
    </div>
  );
}
