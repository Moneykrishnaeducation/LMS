import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { 
  GraduationCap, 
  Search, 
  Bell, 
  User as UserIcon, 
  BookOpen, 
  Video, 
  Award, 
  LayoutDashboard, 
  PlusCircle, 
  ShieldCheck, 
  LogOut, 
  ChevronDown,
  Sparkles,
  Menu,
  X,
  Users,
  Settings
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { RoleType } from '../../types';

export interface NavbarProps {
  fluid?: boolean;
  onMobileMenuToggle?: () => void;
  isMobileMenuOpen?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  fluid = false,
  onMobileMenuToggle,
  isMobileMenuOpen = false,
}) => {
  const { user, role, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/courses?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const roleBadgeColors: Record<RoleType, string> = {
    student: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    instructor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    admin: 'bg-purple-50 text-purple-700 border-purple-200',
    staff: 'bg-amber-50 text-amber-700 border-amber-200',
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/95 backdrop-blur shadow-xs">
      <div className={fluid ? "w-full px-3 sm:px-6 lg:px-8" : "max-w-7xl mx-auto px-3 sm:px-6 lg:px-8"}>
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-4 min-w-0">
          
          {/* Logo & Brand */}
          <div className="flex items-center gap-3 sm:gap-6 min-w-0">
            <Link to="/" className="flex items-center group py-1 min-w-0">
              <img 
                src="/logo_of_MKE.webp" 
                alt="Money Krishna Education" 
                width={750}
                height={126}
                className="h-7 sm:h-10 w-auto max-w-[155px] sm:max-w-[240px] object-contain transition-all duration-200 group-hover:opacity-95" 
              />
            </Link>

            {/* Desktop Navigation links */}
            <nav className="hidden md:flex items-center gap-1">
              <Link 
                to="/courses" 
                className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                  location.pathname === '/courses' 
                    ? 'text-emerald-600 bg-emerald-50/70 font-semibold' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                }`}
              >
                Explore Courses
              </Link>
              <Link 
                to="/live-classes" 
                className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                  location.pathname === '/live-classes' 
                    ? 'text-emerald-600 bg-emerald-50/70 font-semibold' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                }`}
              >
                Live Sessions
              </Link>
              <Link 
                to="/reviews" 
                className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                  location.pathname === '/reviews' 
                    ? 'text-emerald-600 bg-emerald-50/70 font-semibold' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                }`}
              >
                Community Reviews
              </Link>
              {isAuthenticated && (
                <Link 
                  to={role === 'admin' ? '/admin/dashboard' : (role === 'instructor' || role === 'staff') ? '/staff/dashboard' : '/student/dashboard'} 
                  className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                    location.pathname.includes('dashboard') 
                      ? 'text-emerald-600 bg-emerald-50/70 font-semibold' 
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                  }`}
                >
                  My Workspace
                </Link>
              )}
            </nav>
          </div>

          {/* Search bar */}
          <div className="hidden lg:flex flex-1 max-w-md mx-2">
            <form onSubmit={handleSearch} className="w-full relative">
              <input
                type="text"
                placeholder="Search across courses, skills, and topics..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm bg-slate-100/80 border border-transparent rounded-full focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 transition-all outline-none"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </form>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            
            {/* User Role Badge (Read-only) */}
            {isAuthenticated && (
              <div
                className={`hidden sm:flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 text-xs font-semibold rounded-lg border shadow-2xs ${roleBadgeColors[role]}`}
                title={`Active: ${role.toUpperCase()}`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="capitalize">{role} Workspace</span>
              </div>
            )}

            {/* Quick Action Button for Admin */}
            {role === 'admin' && (
              <Link
                to="/admin/course-create"
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm shadow-emerald-200 transition-all"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Create Course</span>
              </Link>
            )}

            {/* Notification Bell */}
            <button
              type="button"
              aria-label="Notifications"
              className="relative p-1.5 sm:p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors shrink-0"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-600 rounded-full ring-2 ring-white"></span>
            </button>

            {/* User Profile Dropdown or Auth Buttons */}
            {isAuthenticated ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center gap-2 p-0.5 sm:p-1 sm:pl-2 text-sm rounded-full hover:bg-slate-100 transition-colors shrink-0"
                >
                  <span className="hidden sm:block text-xs font-semibold text-slate-800">
                    {user?.first_name || user?.username} {user?.last_name || ''}
                  </span>
                  {user?.profile_image ? (
                    <img
                      src={user.profile_image}
                      alt={user.first_name || user.username}
                      className="w-8 h-8 rounded-full object-cover ring-2 ring-emerald-200 shadow-2xs"
                      onError={(e) => {
                        // Fallback on error
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center font-bold text-xs ring-2 ring-emerald-200">
                      {(user?.first_name?.[0] || user?.username?.[0] || 'U').toUpperCase()}
                    </div>
                  )}
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-xl bg-white shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in">
                    <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3">
                      {user?.profile_image ? (
                        <img
                          src={user.profile_image}
                          alt={user.first_name || user.username}
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-100 shrink-0"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center font-bold text-sm shrink-0">
                          {(user?.first_name?.[0] || user?.username?.[0] || 'U').toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {user?.first_name || user?.username} {user?.last_name || ''}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                        <span className="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase">
                          {role}
                        </span>
                      </div>
                    </div>

                    <div className="py-1">
                      {role === 'admin' ? (
                        <>
                          <Link
                            to="/admin/dashboard"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <LayoutDashboard className="w-4 h-4 text-slate-400" />
                            <span>Admin Dashboard</span>
                          </Link>
                          <Link
                            to="/admin/users"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <Users className="w-4 h-4 text-slate-400" />
                            <span>User Management</span>
                          </Link>
                          <Link
                            to="/admin/audit-logs"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <ShieldCheck className="w-4 h-4 text-slate-400" />
                            <span>Security & Audit Logs</span>
                          </Link>
                        </>
                      ) : (role === 'instructor' || role === 'staff') ? (
                        <>
                          <Link
                            to="/staff/dashboard"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <LayoutDashboard className="w-4 h-4 text-slate-400" />
                            <span>Staff Dashboard</span>
                          </Link>
                          <Link
                            to="/staff/my-courses"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <BookOpen className="w-4 h-4 text-slate-400" />
                            <span>Course Management</span>
                          </Link>
                          <Link
                            to="/staff/students"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <Users className="w-4 h-4 text-slate-400" />
                            <span>Student Directory</span>
                          </Link>
                        </>
                      ) : (
                        <>
                          <Link
                            to="/student/dashboard"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <LayoutDashboard className="w-4 h-4 text-slate-400" />
                            <span>Student Dashboard</span>
                          </Link>
                          <Link
                            to="/student/profile"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <UserIcon className="w-4 h-4 text-slate-400" />
                            <span>My Profile</span>
                          </Link>
                          <Link
                            to="/student/my-courses"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <BookOpen className="w-4 h-4 text-slate-400" />
                            <span>My Enrolled Courses</span>
                          </Link>
                          <Link
                            to="/student/certificates"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <Award className="w-4 h-4 text-slate-400" />
                            <span>My Certificates</span>
                          </Link>
                          <Link
                            to="/student/live-classes"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <Video className="w-4 h-4 text-slate-400" />
                            <span>Live Classes</span>
                          </Link>
                          <Link
                            to="/student/settings"
                            onClick={() => setDropdownOpen(false)}
                            className="flex items-center gap-2.5 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50"
                          >
                            <Settings className="w-4 h-4 text-slate-400" />
                            <span>Account Settings</span>
                          </Link>
                        </>
                      )}
                    </div>

                    <div className="pt-1 border-t border-slate-100">
                      <button
                        onClick={() => {
                          setDropdownOpen(false);
                          logout();
                          navigate('/login');
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-sm transition-all"
                >
                  Sign In
                </Link>
              </div>
            )}

            {/* Mobile menu trigger */}
            <button
              type="button"
              onClick={() => (onMobileMenuToggle ? onMobileMenuToggle() : setMobileMenuOpen(!mobileMenuOpen))}
              aria-label="Toggle navigation menu"
              className="md:hidden p-1.5 sm:p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
            >
              {(onMobileMenuToggle ? isMobileMenuOpen : mobileMenuOpen) ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown (for public / non-sidebar pages) */}
        {!onMobileMenuToggle && mobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-slate-200 space-y-2">
            <Link
              to="/courses"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Explore Courses
            </Link>
            <Link
              to="/live-classes"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Live Sessions
            </Link>
            <Link
              to="/reviews"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Community Reviews
            </Link>
            {isAuthenticated ? (
              <Link
                to={role === 'admin' ? '/admin/dashboard' : (role === 'instructor' || role === 'staff') ? '/staff/dashboard' : '/student/dashboard'}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-bold text-emerald-600 bg-emerald-50/70 hover:bg-emerald-100/70 rounded-lg"
              >
                {role === 'admin' ? '🛡️ Admin Console' : (role === 'instructor' || role === 'staff') ? '💼 Staff Operations' : '🎓 Student Workspace'}
              </Link>
            ) : (
              <div className="pt-2 border-t border-slate-100 flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 py-2 text-center text-xs font-semibold text-white bg-indigo-600 rounded-lg"
                >
                  Sign In
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
