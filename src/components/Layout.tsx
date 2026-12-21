import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ClipboardList,
  ExternalLink,
  FilePlus2,
  Globe,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  ShieldCheck,
  UserCircle2,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { APP_INFO, ROLE_LABELS } from '@/src/lib/constants';

export function PrototypeBanner() {
  const { appConfig } = useAuth();
  const enabled = appConfig ? appConfig.prototypeNoticeEnabled : true;
  if (!enabled) return null;
  const text = appConfig?.prototypeNoticeText || APP_INFO.defaultPrototypeNotice;

  return (
    <div className="bg-slate-900 text-slate-200 text-xs px-4 py-2 text-center border-b border-slate-800">
      <span>{text}</span>
      <span className="mx-2 text-slate-500" aria-hidden="true">·</span>
      <a
        href={APP_INFO.officialGrievanceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2 text-white hover:text-blue-200 inline-flex items-center gap-1 whitespace-nowrap"
      >
        Official AITS grievance portal
        <ExternalLink className="w-3 h-3" aria-hidden="true" />
      </a>
    </div>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <PrototypeBanner />
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Fix My Campus
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600" aria-label="Primary">
            <a href="/#how-it-works" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="/#categories" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Categories
            </a>
            <a href="/#campus" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Campus
            </a>
            <a href="/#privacy" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Confidentiality
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <Link
              to={user ? '/dashboard' : '/auth'}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-blue-900 transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Dashboard' : 'Sign In'}
            </Link>
          </div>

          <button
            type="button"
            className="md:hidden p-2 -mr-2 text-slate-700 hover:bg-slate-100 rounded-lg"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            <a href="/#how-it-works" onClick={() => setMenuOpen(false)} className="block py-2 text-sm font-medium text-slate-700">
              How it works
            </a>
            <a href="/#categories" onClick={() => setMenuOpen(false)} className="block py-2 text-sm font-medium text-slate-700">
              Categories
            </a>
            <a href="/#campus" onClick={() => setMenuOpen(false)} className="block py-2 text-sm font-medium text-slate-700">
              Campus
            </a>
            <a href="/#privacy" onClick={() => setMenuOpen(false)} className="block py-2 text-sm font-medium text-slate-700">
              Confidentiality
            </a>
            <div className="pt-2">
              <Link
                to={user ? '/dashboard' : '/auth'}
                onClick={() => setMenuOpen(false)}
                className="block w-full text-center px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg"
              >
                {user ? 'Open Dashboard' : 'Sign In'}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <p className="text-base font-bold text-white">{APP_INFO.name}</p>
            <p className="text-sm text-slate-400 mt-1">{APP_INFO.tagline}</p>
            <p className="text-xs text-slate-400 mt-4 leading-relaxed">
              Intended for {APP_INFO.institution}.<br />
              {APP_INFO.campusAddress}
            </p>
          </div>
          <div className="space-y-2.5 text-sm">
            <p className="text-xs font-semibold text-slate-400 mb-3">Platform</p>
            <Link to="/report" className="block hover:text-white transition-colors">
              Report an Issue
            </Link>
            <Link to="/complaints" className="block hover:text-white transition-colors">
              Track a Complaint
            </Link>
            <Link to="/operational" className="block hover:text-white transition-colors">
              Operational Campus Issues
            </Link>
            <Link to="/grievances" className="block hover:text-white transition-colors">
              Confidential Grievances
            </Link>
            <Link to="/admin" className="block hover:text-white transition-colors">
              Admin Portal
            </Link>
          </div>
          <div className="space-y-2.5 text-sm">
            <p className="text-xs font-semibold text-slate-400 mb-3">Official AITS Kadapa Resources</p>
            <a href={APP_INFO.officialSiteUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
              Official website <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <br />
            <a href={APP_INFO.officialGrievanceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
              Official grievance redressal portal <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <p className="text-xs text-slate-500 pt-3 leading-relaxed">
              Not affiliated as an official institutional service unless formally authorized by AITS Kadapa.
              Not an emergency response service.
            </p>
          </div>
        </div>
        <div className="border-t border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>Fix My Campus · Student-developed prototype for AITS Kadapa</span>
            <span>Campus photography attributed to aitskadapa.ac.in</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

export function AppLayout({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const {
    profile,
    user,
    effectiveRole,
    isAdmin,
    isStaffOrAssignee,
    isGrievanceOfficer,
    unreadNotifications,
    logout,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navItems: NavItem[] = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { to: '/report', label: 'Report an Issue', icon: FilePlus2 },
    { to: '/complaints', label: 'My Complaints', icon: ClipboardList },
    { to: '/operational', label: 'Operational Issues', icon: Globe },
    { to: '/grievances', label: isGrievanceOfficer ? 'Grievance Queue' : 'Confidential Report', icon: Lock },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: unreadNotifications },
  ];

  if (isStaffOrAssignee) {
    navItems.push({ to: '/staff', label: 'Assigned Work', icon: Wrench });
  }
  if (isAdmin) {
    navItems.push({ to: '/admin', label: 'Admin Portal', icon: ShieldCheck });
  }

  navItems.push({ to: '/profile', label: 'Profile & Role', icon: UserCircle2 });

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  const renderLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1" aria-label="Workspace navigation">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </span>
            {item.badge && item.badge > 0 ? (
              <span className="text-xs font-mono tabular-nums font-semibold px-1.5 py-0.5 rounded bg-blue-700 text-white">
                {item.badge > 99 ? '99+' : item.badge}
              </span>
            ) : null}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <PrototypeBanner />
      <div className="flex-1 flex min-w-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-slate-200 p-4 justify-between">
          <div>
            <Link to="/" className="block px-3 py-2 mb-5">
              <span className="text-base font-bold tracking-tight text-slate-900 block">
                Fix My Campus
              </span>
              <span className="text-xs text-slate-500 block mt-0.5">AITS Kadapa</span>
            </Link>
            {renderLinks()}
          </div>

          <div className="pt-4 mt-6 border-t border-slate-200 px-2 space-y-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">
                {profile?.displayName || user?.displayName || user?.email}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {ROLE_LABELS[effectiveRole]}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-slate-900/40" onClick={() => setDrawerOpen(false)} />
            <div className="relative z-10 w-72 max-w-[85vw] bg-white h-full p-4 flex flex-col justify-between shadow-xl">
              <div>
                <div className="flex items-center justify-between px-2 pb-4 mb-3 border-b border-slate-200">
                  <Link to="/" onClick={() => setDrawerOpen(false)} className="text-base font-bold text-slate-900">
                    Fix My Campus
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
                    aria-label="Close menu"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {renderLinks(() => setDrawerOpen(false))}
              </div>
              <div className="pt-4 border-t border-slate-200 space-y-2">
                <div className="px-2">
                  <p className="text-sm font-medium text-slate-900 truncate">
                    {profile?.displayName || user?.displayName || user?.email}
                  </p>
                  <p className="text-xs text-slate-500">{ROLE_LABELS[effectiveRole]}</p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="lg:hidden p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded-lg"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="hidden sm:block text-xs text-slate-500 truncate">{subtitle}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {actions}
              {location.pathname !== '/report' && (
                <Link
                  to="/report"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-white bg-blue-900 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <FilePlus2 className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Report Issue</span>
                  <span className="sm:hidden">Report</span>
                </Link>
              )}
            </div>
          </header>

          <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-7xl w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
