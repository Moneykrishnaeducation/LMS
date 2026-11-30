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
  Settings,
  Home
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
    <header
      className={
        fluid
          ? 'sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md shadow-[0_4px_24px_-6px_rgba(15,45,105,0.08)]'
          : 'sticky top-0 z-40 w-full pt-2.5 px-3 sm:px-5 pointer-events-none'
      }
    >
      <div
        className={
          fluid
            ? 'w-full px-3 sm:px-6 lg:px-8'
            : 'pointer-events-auto w-full lg:w-[92%] max-w-[1600px] mx-auto bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/80 shadow-[0_8px_28px_-6px_rgba(15,45,105,0.12)] px-4 sm:px-6 lg:px-7'
        }
      >
        <div className="flex items-center justify-between h-14 sm:h-16 gap-3 lg:gap-6 min-w-0">
          
          {/* Logo & Brand */}
          <Link to="/" className="flex items-center group py-1 min-w-0 shrink-0">
            <img 
              src="/logo_of_MKE.webp" 
              alt="Money Krishna Education" 
              width={750}
              height={126}
              className="h-7 sm:h-8.5 w-auto max-w-[155px] sm:max-w-[210px] object-contain transition-all duration-200 group-hover:opacity-95" 
            />
          </Link>

          {/* Center Desktop Navigation links */}
          <nav className="hidden md:flex flex-1 items-center justify-center gap-3 lg:gap-6 h-full min-w-0">
            <Link 
              to="/" 
              className={`relative h-full inline-flex items-center gap-1.5 px-1.5 text-[13px] lg:text-sm font-medium transition-colors whitespace-nowrap ${
                location.pathname === '/' 
                  ? 'text-[#0C63E4] font-semibold after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-[#0C63E4]' 
                  : 'text-slate-700 hover:text-[#0C63E4]'
              }`}
            >
              <Home className="w-4 h-4 shrink-0" />
              <span>Home</span>
            </Link>
            <Link 
              to="/courses" 
              className={`relative h-full inline-flex items-center px-1.5 text-[13px] lg:text-sm font-medium transition-colors whitespace-nowrap ${
                location.pathname.startsWith('/courses') 
                  ? 'text-[#0C63E4] font-semibold after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-[#0C63E4]' 
                  : 'text-slate-700 hover:text-[#0C63E4]'
              }`}
            >
              Courses
            </Link>
            <Link 
              to="/live-classes" 
              className={`relative h-full inline-flex items-center px-1.5 text-[13px] lg:text-sm font-medium transition-colors whitespace-nowrap ${
                location.pathname === '/live-classes' 
                  ? 'text-[#0C63E4] font-semibold after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-[#0C63E4]' 
                  : 'text-slate-700 hover:text-[#0C63E4]'
              }`}
            >
              Live Sessions
            </Link>
            <Link 
              to="/reviews" 
              className={`relative h-full inline-flex items-center px-1.5 text-[13px] lg:text-sm font-medium transition-colors whitespace-nowrap ${
                location.pathname === '/reviews' 
                  ? 'text-[#0C63E4] font-semibold after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-[#0C63E4]' 
                  : 'text-slate-700 hover:text-[#0C63E4]'
              }`}
            >
              Community Reviews
            </Link>
            {isAuthenticated && (
              <Link 
                to={role === 'admin' ? '/admin/dashboard' : (role === 'instructor' || role === 'staff') ? '/staff/dashboard' : '/student/dashboard'} 
                className={`relative h-full inline-flex items-center px-1.5 text-[13px] lg:text-sm font-medium transition-colors whitespace-nowrap ${
                  location.pathname.includes('dashboard') 
                    ? 'text-[#0C63E4] font-semibold after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[3px] after:rounded-t-full after:bg-[#0C63E4]' 
                    : 'text-slate-700 hover:text-[#0C63E4]'
                }`}
              >
                My Workspace
              </Link>
            )}
          </nav>

          {/* Right actions (Search + Auth/User) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Search bar */}
            <div className="hidden lg:block w-[220px] xl:w-[280px]">
              <form onSubmit={handleSearch} className="w-full relative">
                <input
                  type="text"
                  placeholder="Search courses, skills, and topics..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50/90 border border-slate-200/90 rounded-full shadow-2xs focus:bg-white focus:border-[#0C63E4] focus:ring-4 focus:ring-blue-500/10 transition-all outline-none placeholder:text-slate-400"
                />
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
              </form>
            </div>
            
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

            {/* Notification Bell (for authenticated users) */}
            {isAuthenticated && (
              <button
                type="button"
                aria-label="Notifications"
                className="relative p-1.5 sm:p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors shrink-0"
              >
                <Bell className="w-4 h-4" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-600 rounded-full ring-2 ring-white"></span>
              </button>
            )}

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
                  className="inline-flex items-center gap-2 px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-semibold text-white bg-gradient-to-r from-[#0C63E4] to-[#084BB5] hover:from-[#0A56C8] hover:to-[#063E98] rounded-full shadow-md shadow-blue-500/25 transition-all"
                >
                  <span className="w-4.5 h-4.5 rounded-full bg-white text-[#0C63E4] flex items-center justify-center shrink-0">
                    <UserIcon className="w-3 h-3" />
                  </span>
                  <span>Sign In</span>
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
            <form onSubmit={handleSearch} className="pb-2 relative">
              <input
                type="text"
                placeholder="Search courses, skills, and topics..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-full focus:bg-white focus:border-[#0C63E4] outline-none"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </form>
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className={`flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg ${
                location.pathname === '/' ? 'text-[#0C63E4] bg-blue-50 font-semibold' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>Home</span>
            </Link>
            <Link
              to="/courses"
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3 py-2 text-sm font-medium rounded-lg ${
                location.pathname.startsWith('/courses') ? 'text-[#0C63E4] bg-blue-50 font-semibold' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              Courses
            </Link>
            <Link
              to="/live-classes"
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3 py-2 text-sm font-medium rounded-lg ${
                location.pathname === '/live-classes' ? 'text-[#0C63E4] bg-blue-50 font-semibold' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              Live Sessions
            </Link>
            <Link
              to="/reviews"
              onClick={() => setMobileMenuOpen(false)}
              className={`block px-3 py-2 text-sm font-medium rounded-lg ${
                location.pathname === '/reviews' ? 'text-[#0C63E4] bg-blue-50 font-semibold' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              Community Reviews
            </Link>
            {isAuthenticated ? (
              <Link
                to={role === 'admin' ? '/admin/dashboard' : (role === 'instructor' || role === 'staff') ? '/staff/dashboard' : '/student/dashboard'}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-sm font-bold text-[#0C63E4] bg-blue-50 hover:bg-blue-100/70 rounded-lg"
              >
                {role === 'admin' ? '🛡️ Admin Console' : (role === 'instructor' || role === 'staff') ? '💼 Staff Operations' : '🎓 Student Workspace'}
              </Link>
            ) : (
              <div className="pt-2 border-t border-slate-100 flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 py-2.5 text-center text-xs font-semibold text-white bg-gradient-to-r from-[#0C63E4] to-[#084BB5] rounded-full shadow-sm"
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
