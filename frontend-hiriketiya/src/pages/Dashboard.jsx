import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { 
  Users, 
  Calendar, 
  TrendingUp, 
  DollarSign, 
  Search, 
  ArrowUpRight, 
  Home, 
  Clock, 
  Percent, 
  FileText, 
  ShieldCheck, 
  UserCheck, 
  BedDouble, 
  CheckCircle,
  AlertTriangle,
  Moon,
  Tag,
  PieChart,
  Receipt,
  CreditCard,
  Sparkles,
  Wallet,
  Building,
  Bed,
  PlusCircle,
  UserPlus,
  Layers
} from 'lucide-react';
import RoomIncomeAnalytics from '../components/RoomIncomeAnalytics';

const Dashboard = () => {
  const { user, currentProperty } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGuest, setSelectedGuest] = useState(null);
  
  const [registrations, setRegistrations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [roomsCount, setRoomsCount] = useState(0);
  const [staff, setStaff] = useState([]);
  const [pendingDiscounts, setPendingDiscounts] = useState([]);
  const [pendingHandovers, setPendingHandovers] = useState([]);
  const [accountantStats, setAccountantStats] = useState(null);
  const [selectedPropertyFilter, setSelectedPropertyFilter] = useState('CURRENT');

  const activePropertyId = (() => {
    if (user?.role !== 'ADMIN') return currentProperty?.id || 2;
    if (selectedPropertyFilter === 'ALL') return null;
    if (selectedPropertyFilter === '1') return 1;
    if (selectedPropertyFilter === '2') return 2;
    return currentProperty?.id || 2;
  })();

  const activePropertyName = (() => {
    if (activePropertyId === 1) return 'Serene Villa - Hiriketiya (Property 1)';
    if (activePropertyId === 2) return 'Serene Villa (Pvt) Ltd - Hiriketiya (Property 2)';
    if (activePropertyId === null) return 'All Properties (Consolidated)';
    return currentProperty?.name || 'Active Property';
  })();

  const API_BASE = import.meta.env.VITE_API_BASE_URL || `http://${window.location.hostname}:8080/api`;

  useEffect(() => {
    // Load rooms count from database
    const fetchRoomsCount = async () => {
      try {
        const propParam = activePropertyId ? `?propertyId=${activePropertyId}` : '';
        const res = await fetch(`${API_BASE}/rooms${propParam}`);
        if (res.ok) {
          const data = await res.json();
          setRoomsCount(data.length);
        }
      } catch (err) {
        console.error('Error fetching rooms count:', err);
      }
    };
    fetchRoomsCount();

    // Load discount requests from server database
    const fetchDiscountRequests = async () => {
      try {
        const propParam = activePropertyId ? `&propertyId=${activePropertyId}` : '';
        const res = await fetch(`${API_BASE}/discount-requests?status=Pending${propParam}`);
        if (res.ok) {
          const data = await res.json();
          setPendingDiscounts(data);
        }
      } catch (err) {
        console.error('Error fetching pending discounts:', err);
      }
    };
    fetchDiscountRequests();
  }, [activePropertyId]);

  const fetchDashboardDataRef = React.useRef();

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const propParam = activePropertyId ? `?propertyId=${activePropertyId}` : '';
      const regPropParam = activePropertyId ? `propertyId=${activePropertyId}&` : '';

      const regRes = await fetch(`${API_BASE}/guest-registrations?${regPropParam}size=1000&role=${user?.role || 'FRONT_OFFICER'}`);
      if (regRes.ok) {
        const regData = await regRes.json();
        setRegistrations(regData.content || []);
      }
      const bookingRes = await fetch(`${API_BASE}/bookings${propParam}`);
      if (bookingRes.ok) {
        const bookingData = await bookingRes.json();
        setBookings(bookingData || []);
      }
      if (user?.role === 'ADMIN') {
        const staffRes = await fetch(`${API_BASE}/auth/users${propParam}`);
        if (staffRes.ok) {
          const staffData = await staffRes.json();
          setStaff(staffData || []);
        }
      }
      if (user?.role === 'ACCOUNTANT' || user?.role === 'ADMIN') {
        const handoverRes = await fetch(`${API_BASE}/billing/accountant/pending${propParam}`);
        if (handoverRes.ok) {
          const handoverData = await handoverRes.json();
          setPendingHandovers(handoverData || []);
        }

        const statsHeaders = activePropertyId ? { 'X-Active-Property': String(activePropertyId) } : {};
        const statsRes = await fetch(`${API_BASE}/accountant/dashboard-stats${propParam}`, {
          headers: statsHeaders
        });
        if (statsRes.ok) {
          const statsData = await statsRes.json();
          setAccountantStats(statsData);
        }
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  fetchDashboardDataRef.current = fetchDashboardData;

  useEffect(() => {
    fetchDashboardData();
  }, [user, currentProperty, selectedPropertyFilter]);

  // Real-time WebSocket connection & Auto-refresh on Window Focus
  useEffect(() => {
    let wsUrl = '';
    try {
      const url = new URL(API_BASE);
      const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl = `${protocol}//${url.host}/ws/registrations`;
    } catch (e) {
      wsUrl = `ws://${window.location.hostname}:8080/ws/registrations`;
    }

    let socket;
    let reconnectTimeout;

    const connect = () => {
      socket = new WebSocket(wsUrl);
      socket.onmessage = (event) => {
        if (event.data === 'update') {
          if (fetchDashboardDataRef.current) fetchDashboardDataRef.current();
        }
      };
      socket.onclose = () => {
        reconnectTimeout = setTimeout(connect, 5000);
      };
      socket.onerror = () => {
        socket.close();
      };
    };

    connect();

    const handleFocus = () => {
      if (fetchDashboardDataRef.current) fetchDashboardDataRef.current();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
      clearTimeout(reconnectTimeout);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  // Helper date formatter
  const formatLocalDate = (dateInput) => {
    if (!dateInput) return '';
    const d = new Date(dateInput);
    if (isNaN(d.getTime())) return String(dateInput).split('T')[0];
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Cross-reference booking for registration
  const getBookingForReg = (reg) => {
    if (!reg) return null;

    // 1. Match by registration bookingNumber
    if (reg.bookingNumber && !reg.bookingNumber.includes('/')) {
      const cleanTargetNum = reg.bookingNumber.trim().toLowerCase();
      const directMatch = bookings.find(b => b.bookingNumber && !b.bookingNumber.includes('/') && b.bookingNumber.trim().toLowerCase() === cleanTargetNum);
      if (directMatch) return directMatch;
    }

    // 2. Match by passportNumber (e.g. SV-D-420 -> D-420)
    const cleanPassportNum = (reg.passportNumber || '').replace(/^SV-?/i, '').trim().toLowerCase();
    if (cleanPassportNum && cleanPassportNum !== 'undefined' && cleanPassportNum !== 'null') {
      const passMatch = bookings.find(b => b.bookingNumber && !b.bookingNumber.includes('/') && b.bookingNumber.trim().toLowerCase() === cleanPassportNum);
      if (passMatch) return passMatch;
    }

    // 3. Match by explicit guestRegistrationId link
    const idMatch = bookings.find(b => b.guestRegistrationId === reg.id && (!b.bookingNumber || !b.bookingNumber.includes('/')));
    if (idMatch) return idMatch;

    // 4. Match by guest name
    const cleanName = (reg.guestName || '').trim().toLowerCase();
    if (cleanName) {
      const nameMatch = bookings.find(b => b.guestName && b.guestName.trim().toLowerCase() === cleanName && (!b.bookingNumber || !b.bookingNumber.includes('/')));
      if (nameMatch) return nameMatch;
    }

    return null;
  };

  // Role Checks
  const isAdmin = user.role === 'ADMIN';
  const isAccountant = user.role === 'ACCOUNTANT';
  const isFrontOfficer = user.role === 'FRONT_OFFICER';

  const todayStr = formatLocalDate(new Date());

  // Deduplicate and prioritize real Online Registrations over Auto-Generated drafts (SV-A-xxx / SV-D-xxx)
  const isDraftReg = (reg) => {
    if (!reg) return false;
    const pNum = (reg.passportNumber || '').trim().toUpperCase();
    return pNum.startsWith('SV-') || reg.isDraft || reg.isAutoGenerated;
  };

  // Group registrations by guest identity (Matching Passport or Normalized Name + Dates)
  const deduplicatedRegistrations = React.useMemo(() => {
    const visibleRegs = registrations.filter(r => !r.isHiddenFromFrontOffice || isAdmin);
    const groups = [];

    visibleRegs.forEach(reg => {
      const regName = (reg.guestName || '').trim().toLowerCase();
      const regIn = formatLocalDate(reg.checkInDate);
      const regOut = formatLocalDate(reg.checkOutDate);
      const cleanPass = (reg.passportNumber || '').replace(/^SV-?/i, '').trim().toLowerCase();

      // Look for existing group
      const existingIndex = groups.findIndex(group => {
        return group.some(item => {
          const itemPass = (item.passportNumber || '').replace(/^SV-?/i, '').trim().toLowerCase();
          const itemName = (item.guestName || '').trim().toLowerCase();
          const itemIn = formatLocalDate(item.checkInDate);
          const itemOut = formatLocalDate(item.checkOutDate);

          // Match by explicit passport link or matching name and overlapping/identical dates
          if (cleanPass && itemPass && cleanPass === itemPass && cleanPass !== 'undefined') return true;
          if (regName && itemName && regName === itemName && regIn === itemIn && regOut === itemOut) return true;
          return false;
        });
      });

      if (existingIndex !== -1) {
        groups[existingIndex].push(reg);
      } else {
        groups.push([reg]);
      }
    });

    // Select the best representative registration from each group
    return groups.map(group => {
      if (group.length === 1) return group[0];
      // Pick real online registration (non SV- draft) first, or latest created
      const realOnline = group.find(r => !isDraftReg(r));
      if (realOnline) return realOnline;
      return group[0];
    });
  }, [registrations, isAdmin]);

  const todayGuestsCount = deduplicatedRegistrations.filter(r => {
    const inDate = formatLocalDate(r.checkInDate);
    return inDate === todayStr;
  }).length;

  const currentlyStayingCount = deduplicatedRegistrations.filter(r => {
    const inDate = formatLocalDate(r.checkInDate);
    const outDate = formatLocalDate(r.checkOutDate);
    if (r.registrationStatus === 'CheckedIn') return true;
    if (r.registrationStatus === 'CheckedOut' || r.registrationStatus === 'Cancelled') return false;
    return inDate && outDate && inDate <= todayStr && outDate >= todayStr;
  }).length;

  const todayLeavingCount = deduplicatedRegistrations.filter(r => {
    const outDate = formatLocalDate(r.checkOutDate);
    return outDate === todayStr && r.registrationStatus !== 'Cancelled';
  }).length;

  const upcomingBookingsCount = deduplicatedRegistrations.filter(r => {
    const inDate = formatLocalDate(r.checkInDate);
    return inDate > todayStr && r.registrationStatus !== 'Cancelled';
  }).length;

  const foCards = {
    todayGuests: todayGuestsCount,
    currentlyStaying: currentlyStayingCount,
    todayLeaving: todayLeavingCount,
    upcomingBookings: upcomingBookingsCount
  };

  const guestRegistrations = deduplicatedRegistrations
    .map(r => {
      const b = getBookingForReg(r);
      return {
        id: r.id,
        name: r.guestName || 'Unnamed Guest',
        passport: r.passportNumber || 'N/A',
        phone: r.whatsappNumber || r.phone || 'N/A',
        nationality: r.nationality || 'N/A',
        in: formatLocalDate(r.checkInDate),
        out: formatLocalDate(r.checkOutDate),
        room: b ? (b.roomNumber || 'Unallocated') : 'Unallocated',
        roomType: b ? (b.roomType || 'N/A') : 'N/A',
        status: b ? (b.paymentStatus || 'Pending') : 'Pending',
        regStatus: r.registrationStatus || 'Pending'
      };
    });

  const filteredGuests = guestRegistrations.filter(g => 
    (g.name && g.name.toLowerCase().includes(searchQuery.toLowerCase())) || 
    (g.passport && g.passport.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-8">
      {/* -------------------- FRONT OFFICE DASHBOARD -------------------- */}
      {isFrontOfficer && (
        <div className="space-y-6">
          {/* Header */}
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Front Office Portal</h2>
            <p className="text-xs text-slate-500 font-medium mt-1">Property: {currentProperty.name}</p>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-emerald-100/60 p-5 rounded-2xl shadow-sm shadow-emerald-500/5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Today's Guests</p>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{foCards.todayGuests}</h3>
              </div>
              <div className="h-10 w-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                <Users className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-white border border-emerald-100/60 p-5 rounded-2xl shadow-sm shadow-emerald-500/5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Currently Staying</p>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{foCards.currentlyStaying}</h3>
              </div>
              <div className="h-10 w-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                <Home className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-white border border-emerald-100/60 p-5 rounded-2xl shadow-sm shadow-emerald-500/5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Today Leaving</p>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{foCards.todayLeaving}</h3>
              </div>
              <div className="h-10 w-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                <Clock className="h-5 w-5" />
              </div>
            </div>

            <div className="bg-white border border-emerald-100/60 p-5 rounded-2xl shadow-sm shadow-emerald-500/5 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Upcoming Bookings</p>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{foCards.upcomingBookings}</h3>
              </div>
              <div className="h-10 w-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
                <Calendar className="h-5 w-5" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 min-w-0 w-full bg-white border border-slate-100 rounded-2xl shadow-sm p-6 space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <h3 className="text-base font-bold text-slate-800 uppercase tracking-wider">Guest Registrations</h3>
                {/* Search */}
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by name/passport..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-1.5 pl-9 pr-4 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-bold uppercase text-xs">
                      <th className="py-3">Guest</th>
                      <th className="py-3">Passport</th>
                      <th className="py-3">Dates</th>
                      <th className="py-3">Room</th>
                      <th className="py-3">Reg Status</th>
                      <th className="py-3">Payment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 font-medium text-slate-600">
                    {filteredGuests.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-8 text-center text-slate-400 text-sm">
                          No guest registrations found.
                        </td>
                      </tr>
                    ) : (
                      filteredGuests.map((g) => (
                        <tr 
                          key={g.id} 
                          onClick={() => setSelectedGuest(g)}
                          className={`hover:bg-slate-50/60 cursor-pointer transition ${selectedGuest?.id === g.id ? 'bg-emerald-50/40 text-emerald-800' : ''}`}
                        >
                          <td className="py-3.5 font-bold text-slate-800">
                            <div>{g.name}</div>
                            <div className="text-xs font-normal text-slate-400">{g.nationality}</div>
                          </td>
                          <td className="py-3.5 font-mono text-xs text-slate-600">{g.passport}</td>
                          <td className="py-3.5 text-xs">
                            <div className="text-slate-700 font-semibold">{g.in}</div>
                            <div className="text-slate-400">to {g.out}</div>
                          </td>
                          <td className="py-3.5">
                            <span className="font-semibold text-slate-800">
                              {g.room === 'Unallocated' ? 'Unallocated' : 'Room ' + g.room}
                            </span>
                          </td>
                          <td className="py-3.5">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap inline-block ${
                              g.regStatus === 'CheckedIn'
                                ? 'bg-emerald-100 text-emerald-800'
                                : g.regStatus === 'CheckedOut'
                                ? 'bg-slate-100 text-slate-600'
                                : g.regStatus === 'Confirmed'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {g.regStatus === 'CheckedIn' ? 'Checked In' : g.regStatus === 'CheckedOut' ? 'Checked Out' : g.regStatus}
                            </span>
                          </td>
                          <td className="py-3.5">
                            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap inline-block ${
                              g.status === 'Paid' 
                                ? 'bg-emerald-100 text-emerald-800' 
                                : g.status === 'Pending' 
                                ? 'bg-amber-100 text-amber-800' 
                                : 'bg-rose-100 text-rose-800'
                            }`}>
                              {g.status}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Guest Details Panel */}
            <div className="min-w-0 w-full bg-white border border-slate-100 rounded-2xl shadow-sm p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-800 uppercase tracking-wider">Guest Details</h3>
              {selectedGuest ? (
                <div className="space-y-4 text-sm text-slate-600 font-semibold">
                  <div className="flex items-center gap-3 pb-3 border-b border-slate-50">
                    <div className="h-10 w-10 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-800 font-extrabold text-sm">
                      {selectedGuest.name.charAt(0)}
                    </div>
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">{selectedGuest.name}</p>
                      <p className="text-xs text-slate-400 font-bold">{selectedGuest.nationality}</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="flex justify-between">
                      <span className="text-slate-400">Passport Number:</span>
                      <span className="font-mono text-slate-800">{selectedGuest.passport}</span>
                    </p>
                    <p className="flex justify-between">
                      <span className="text-slate-400">WhatsApp:</span>
                      <span className="text-slate-800">{selectedGuest.phone}</span>
                    </p>
                    <p className="flex justify-between">
                      <span className="text-slate-400">Check-In:</span>
                      <span className="text-slate-800">{selectedGuest.in}</span>
                    </p>
                    <p className="flex justify-between">
                      <span className="text-slate-400">Check-Out:</span>
                      <span className="text-slate-800">{selectedGuest.out}</span>
                    </p>
                    <p className="flex justify-between">
                      <span className="text-slate-400">Allocated Room:</span>
                      <span className="text-emerald-700 font-bold">
                        {selectedGuest.room === 'Unallocated' ? 'Unallocated' : 'Room ' + selectedGuest.room}
                      </span>
                    </p>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center text-slate-450 text-sm">
                  Select a guest from the list to view complete registration records.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* -------------------- ADMIN DASHBOARD -------------------- */}
      {isAdmin && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Admin Control Panel</h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">Active Scope: <span className="font-bold text-emerald-700">{activePropertyName}</span></p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">Property Filter:</span>
              <select
                value={selectedPropertyFilter}
                onChange={(e) => setSelectedPropertyFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-sm"
              >
                <option value="CURRENT">Default Property ({currentProperty?.name})</option>
                <option value="2">Property 2: Serene Villa (Pvt) Ltd - Hiriketiya</option>
                <option value="1">Property 1: Serene Villa - Hiriketiya</option>
                <option value="ALL">All Properties (Consolidated)</option>
              </select>
            </div>
          </div>

          {/* Calculations */}
          {(() => {
            const foStaffCount = staff.filter(s => s.role === 'FRONT_OFFICER').length;
            const accountantCount = staff.filter(s => s.role === 'ACCOUNTANT').length;

            const totalBookings = bookings.length;
            const directBookings = bookings.filter(b => b.bookingType === 'Direct').length;
            const bookingComBookings = bookings.filter(b => b.bookingType === 'Booking.com').length;

            const directPercent = totalBookings > 0 ? Math.round((directBookings / totalBookings) * 100) : 0;
            const bookingComPercent = totalBookings > 0 ? Math.round((bookingComBookings / totalBookings) * 100) : 0;

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="bg-white border border-slate-100 rounded-2xl shadow-sm p-6 space-y-4">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <UserCheck className="h-4.5 w-4.5 text-emerald-600" /> Staff & Roles
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">Create, manage, and monitor activities performed by Front Office and Accountant roles.</p>
                  <div className="flex gap-2">
                    <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-bold">{foStaffCount} FO Staff</span>
                    <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-bold">{accountantCount} Accountant</span>
                  </div>
                </div>

                <div className="bg-white border border-slate-100 rounded-2xl shadow-sm p-6 space-y-4">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <BedDouble className="h-4.5 w-4.5 text-emerald-600" /> Room Management
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">Manage room configurations, view amenities, upload photos, and update availability status.</p>
                  <span className="text-xs font-bold text-emerald-700 block">Total Rooms: {roomsCount} ({currentProperty.name})</span>
                </div>

                <div className="bg-white border border-slate-100 rounded-2xl shadow-sm p-6 space-y-4">
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <TrendingUp className="h-4.5 w-4.5 text-emerald-600" /> Booking Source Analytics
                  </h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span className="text-slate-500">Direct Bookings</span>
                      <span className="font-bold text-slate-805">{directBookings} ({directPercent}%)</span>
                    </div>
                    <div className="flex justify-between font-semibold">
                      <span className="text-slate-500">Booking.com</span>
                      <span className="font-bold text-slate-805">{bookingComBookings} ({bookingComPercent}%)</span>
                    </div>
                  </div>
                </div>



                <div className="bg-white border border-slate-100 rounded-2xl shadow-sm p-6 space-y-4 col-span-1 md:col-span-2 lg:col-span-3">
                  <div className="flex justify-between items-center">
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                      <Percent className="h-4.5 w-4.5 text-emerald-600" /> Pending Discount Approvals
                    </h3>
                    <button 
                      onClick={() => navigate('/discounts')}
                      className="text-xs font-bold text-emerald-600 hover:text-emerald-700 transition flex items-center gap-1"
                    >
                      Manage Discounts <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="border border-slate-100 rounded-xl overflow-hidden text-xs font-semibold text-slate-600">
                    {pendingDiscounts.length === 0 ? (
                      <div className="p-8 text-center text-slate-400 font-bold">
                        No pending discount approval requests.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-100 text-slate-400 font-bold uppercase tracking-wider">
                              <th className="p-3">Booking Ref</th>
                              <th className="p-3">Guest Name</th>
                              <th className="p-3">Total Amount</th>
                              <th className="p-3">Discount</th>
                              <th className="p-3">Reason</th>
                              <th className="p-3 text-right">Requested By</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {pendingDiscounts.map((req) => (
                              <tr key={req.id} className="hover:bg-slate-50/50 transition">
                                <td className="p-3 font-mono text-emerald-700 font-bold">{req.bookingRef}</td>
                                <td className="p-3 text-slate-900">{req.guestName}</td>
                                <td className="p-3 font-mono">LKR {req.totalAmount.toLocaleString()}</td>
                                <td className="p-3 text-emerald-700 font-extrabold font-mono">{req.requestedDiscount}</td>
                                <td className="p-3 text-slate-500 font-normal">{req.reason}</td>
                                <td className="p-3 text-right">
                                  <div className="flex flex-col items-end">
                                    <span className="font-bold text-slate-900">{req.requestedBy}</span>
                                    <span className="text-[9px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded-full mt-0.5 uppercase tracking-wide">
                                      {staff.find(s => s.username === req.requestedBy)?.role?.replace('_', ' ') || 'Front Officer'}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>

                {/* Approved Discounts & Applied Reductions Section on Dashboard */}
                {(() => {
                  const savedDiscounts = localStorage.getItem('pms_discounts');
                  const allDiscounts = savedDiscounts ? JSON.parse(savedDiscounts) : [];
                  const approvedDiscounts = allDiscounts.filter(d => d.status === 'Approved');

                  if (approvedDiscounts.length === 0) return null;

                  return (
                    <div className="bg-white border border-slate-100 rounded-2xl shadow-sm p-6 space-y-4 col-span-1 md:col-span-2 lg:col-span-3">
                      <div className="flex justify-between items-center">
                        <h3 className="text-sm font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-2">
                          <CheckCircle className="h-4.5 w-4.5 text-emerald-600" /> Approved Discounts & Reduced Final Bills ({approvedDiscounts.length})
                        </h3>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider bg-slate-50 px-2.5 py-1 rounded-md border border-slate-200/60">
                          Auto-Deducted from Final Bill
                        </span>
                      </div>

                      <div className="border border-emerald-100/60 rounded-xl overflow-hidden text-xs font-semibold">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse">
                            <thead>
                              <tr className="bg-emerald-50/50 border-b border-emerald-100 text-emerald-800 font-bold uppercase tracking-wider text-[9px]">
                                <th className="p-3">Booking Ref</th>
                                <th className="p-3">Guest Name</th>
                                <th className="p-3">Original Total</th>
                                <th className="p-3">Discount Deducted</th>
                                <th className="p-3">Reduced Net Total</th>
                                <th className="p-3">Approved By</th>
                                <th className="p-3 text-right">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-emerald-50/60 text-slate-700">
                              {approvedDiscounts.map((disc) => {
                                const rawDiscountNum = parseFloat(String(disc.requestedDiscount).replace(/[^\d.-]/g, '')) || 0;
                                const originalTot = disc.totalAmount || 0;
                                const reducedTot = Math.max(0, originalTot - rawDiscountNum);
                                const curr = disc.currency || (String(disc.requestedDiscount).includes('LKR') ? 'LKR' : 'USD');

                                return (
                                  <tr key={disc.id} className="hover:bg-emerald-50/30 transition">
                                    <td className="p-3 font-mono text-emerald-700 font-bold">
                                      {disc.bookingRef}
                                    </td>
                                    <td className="p-3 font-bold text-slate-900">{disc.guestName}</td>
                                    <td className="p-3 font-mono text-slate-500 line-through">
                                      {curr} {originalTot.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="p-3 font-mono font-bold text-rose-600">
                                      -{curr} {rawDiscountNum.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="p-3 font-mono font-extrabold text-emerald-700 bg-emerald-50/30">
                                      {curr} {reducedTot.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                    </td>
                                    <td className="p-3 text-slate-500">
                                      <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full text-[9px] font-bold">
                                        ✓ {disc.approvedBy || 'Admin'}
                                      </span>
                                    </td>
                                    <td className="p-3 text-right">
                                      <button
                                        type="button"
                                        onClick={() => navigate('/registrations')}
                                        className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-lg text-[10px] font-bold transition shadow-xs cursor-pointer"
                                      >
                                        <FileText className="h-3 w-3" /> View Final Bill
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })()}

        </div>
      )}

      {/* -------------------- FINANCIAL ANALYTICS & ACCOUNTANT SECTION (ADMIN & ACCOUNTANT) -------------------- */}
      {(isAccountant || isAdmin) && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                {isAdmin ? 'Property Financial Analytics & Reconciliation' : 'Accountant Financial Analytics'}
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">Property Scope: <span className="font-bold text-emerald-700">{activePropertyName}</span></p>
            </div>
            <div className="flex items-center gap-2">
              {isAdmin && (
                <select
                  value={selectedPropertyFilter}
                  onChange={(e) => setSelectedPropertyFilter(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-sm"
                >
                  <option value="CURRENT">Default Property ({currentProperty?.name})</option>
                  <option value="2">Property 2: Serene Villa (Pvt) Ltd - Hiriketiya</option>
                  <option value="1">Property 1: Serene Villa - Hiriketiya</option>
                  <option value="ALL">All Properties (Consolidated)</option>
                </select>
              )}
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200/60 px-3 py-1.5 rounded-lg whitespace-nowrap">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span> Live Property Scoped
              </span>
            </div>
          </div>

          {/* 1. Primary Financial Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Gross Revenue */}
            <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-sm hover:shadow-md transition">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Gross Total Revenue</p>
                <div className="h-10 w-10 bg-slate-100 text-slate-700 rounded-xl flex items-center justify-center">
                  <DollarSign className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3">
                <h3 className="text-xl font-extrabold text-slate-900">
                  LKR {Number(accountantStats?.totalRevenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h3>
                <p className="text-[11px] text-slate-400 font-medium mt-0.5">Sum of all collected payments</p>
              </div>
            </div>

            {/* Card 2: Web Booking Other Charges (Deductions) */}
            <div className="bg-white border border-amber-100/80 p-5 rounded-2xl shadow-sm hover:shadow-md transition bg-amber-50/10">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-amber-700 uppercase tracking-wider">Other Charges / Deductions</p>
                <div className="h-10 w-10 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center">
                  <Receipt className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3">
                <h3 className="text-xl font-extrabold text-amber-700">
                  LKR {Number(accountantStats?.totalOtherCharges || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h3>
                <p className="text-[11px] text-amber-600/80 font-medium mt-0.5">Channel deductions & other fees</p>
              </div>
            </div>

            {/* Card 3: Card Processing Charges (3%) */}
            <div className="bg-white border border-blue-100/80 p-5 rounded-2xl shadow-sm hover:shadow-md transition bg-blue-50/10">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">Card Charges (3%)</p>
                <div className="h-10 w-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
                  <CreditCard className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3">
                <h3 className="text-xl font-extrabold text-blue-700">
                  LKR {Number(accountantStats?.totalCardCharges || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h3>
                <p className="text-[11px] text-blue-600/80 font-medium mt-0.5">Bank processing commissions</p>
              </div>
            </div>

            {/* Card 4: Net Reconciled Revenue */}
            <div className="bg-white border border-emerald-200 p-5 rounded-2xl shadow-sm hover:shadow-md transition bg-emerald-50/30">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Net Reconciled Revenue</p>
                <div className="h-10 w-10 bg-emerald-100 text-emerald-700 rounded-xl flex items-center justify-center">
                  <Sparkles className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-3">
                <h3 className="text-xl font-extrabold text-emerald-900 font-mono">
                  LKR {Number(accountantStats?.netRevenue || accountantStats?.totalRevenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h3>
                <p className="text-[11px] text-emerald-700 font-medium mt-0.5">Gross minus other charges</p>
              </div>
            </div>
          </div>

          {/* 2. Collections by Payment Method Breakdown (with Interactive Pie / Donut Chart) */}
          <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <PieChart className="h-4.5 w-4.5 text-emerald-600" /> Collections Breakdown by Payment Method
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Real-time revenue distribution across Cash, Card & Bank channels</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/60">
                  Total: LKR {Number(accountantStats?.totalRevenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-[10px] font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded-md border border-slate-200/50">
                  100% Reconciled
                </span>
              </div>
            </div>

            {(() => {
              const cash = Number(accountantStats?.cashRevenue || 0);
              const card = Number(accountantStats?.cardRevenue || 0);
              const bank = Number(accountantStats?.bankTransferRevenue || 0);
              const total = (cash + card + bank) > 0 ? (cash + card + bank) : (Number(accountantStats?.totalRevenue || 0) || 1);

              const cashPct = total > 0 ? Math.round((cash / total) * 100) : 0;
              const cardPct = total > 0 ? Math.round((card / total) * 100) : 0;
              const bankPct = total > 0 ? Math.max(0, 100 - cashPct - cardPct) : 0;

              // Donut calculations (circumference for radius 40 = 2 * PI * 40 = ~251.327)
              const C = 251.327;
              const cashStroke = (cash / total) * C;
              const cardStroke = (card / total) * C;
              const bankStroke = (bank / total) * C;

              const cardOffset = -cashStroke;
              const bankOffset = -(cashStroke + cardStroke);

              return (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center pt-2">
                  {/* Left: Modern SVG Pie / Donut Chart */}
                  <div className="lg:col-span-4 flex flex-col items-center justify-center p-4 bg-slate-50/60 rounded-2xl border border-slate-100">
                    <div className="relative flex items-center justify-center">
                      <svg className="w-36 h-36 transform -rotate-90" viewBox="0 0 100 100">
                        {/* Background track */}
                        <circle
                          cx="50"
                          cy="50"
                          r="40"
                          className="stroke-slate-200"
                          strokeWidth="12"
                          fill="transparent"
                        />
                        {/* Cash Segment */}
                        {cash > 0 && (
                          <circle
                            cx="50"
                            cy="50"
                            r="40"
                            className="stroke-emerald-500 transition-all duration-700 ease-out"
                            strokeWidth="12"
                            strokeDasharray={`${cashStroke} ${C}`}
                            strokeDashoffset="0"
                            strokeLinecap="round"
                            fill="transparent"
                          />
                        )}
                        {/* Card Segment */}
                        {card > 0 && (
                          <circle
                            cx="50"
                            cy="50"
                            r="40"
                            className="stroke-blue-500 transition-all duration-700 ease-out"
                            strokeWidth="12"
                            strokeDasharray={`${cardStroke} ${C}`}
                            strokeDashoffset={cardOffset}
                            strokeLinecap="round"
                            fill="transparent"
                          />
                        )}
                        {/* Bank Segment */}
                        {bank > 0 && (
                          <circle
                            cx="50"
                            cy="50"
                            r="40"
                            className="stroke-purple-500 transition-all duration-700 ease-out"
                            strokeWidth="12"
                            strokeDasharray={`${bankStroke} ${C}`}
                            strokeDashoffset={bankOffset}
                            strokeLinecap="round"
                            fill="transparent"
                          />
                        )}
                      </svg>
                      {/* Center Info in Donut */}
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Methods</span>
                        <span className="text-sm font-extrabold text-slate-900 font-mono">3 Channels</span>
                        <span className="text-[9px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.2 rounded-full mt-0.5">Live</span>
                      </div>
                    </div>

                    {/* Chart Legend */}
                    <div className="flex items-center justify-center gap-4 mt-4 w-full text-[11px] font-semibold text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
                        <span>Cash ({cashPct}%)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-blue-500"></span>
                        <span>Card ({cardPct}%)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-purple-500"></span>
                        <span>Bank ({bankPct}%)</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Detailed Metric Cards with Mini Progress Bars */}
                  <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {/* Cash Collections */}
                    <div className="bg-emerald-50/40 border border-emerald-100/80 p-4 rounded-xl flex flex-col justify-between shadow-2xs hover:shadow-sm transition">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-emerald-500"></span>
                          <p className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider">Cash Collected</p>
                        </div>
                        <div className="h-7 w-7 bg-emerald-100/70 text-emerald-700 rounded-lg flex items-center justify-center">
                          <DollarSign className="h-3.5 w-3.5" />
                        </div>
                      </div>
                      <div className="my-2.5">
                        <h4 className="text-lg font-extrabold text-emerald-950 font-mono">
                          LKR {cash.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </h4>
                        <p className="text-[10px] text-emerald-700/80 font-medium mt-0.5">Physical cash receipts</p>
                      </div>
                      <div className="space-y-1 pt-1 border-t border-emerald-100/60">
                        <div className="flex justify-between text-[10px] font-bold text-emerald-800">
                          <span>Share</span>
                          <span className="font-mono">{cashPct}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-emerald-100/60 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${cashPct}%` }}></div>
                        </div>
                      </div>
                    </div>

                    {/* Card Collections */}
                    <div className="bg-blue-50/40 border border-blue-100/80 p-4 rounded-xl flex flex-col justify-between shadow-2xs hover:shadow-sm transition">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-blue-500"></span>
                          <p className="text-[11px] font-bold text-blue-800 uppercase tracking-wider">Card / POS</p>
                        </div>
                        <div className="h-7 w-7 bg-blue-100/70 text-blue-700 rounded-lg flex items-center justify-center">
                          <CreditCard className="h-3.5 w-3.5" />
                        </div>
                      </div>
                      <div className="my-2.5">
                        <h4 className="text-lg font-extrabold text-blue-950 font-mono">
                          LKR {card.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </h4>
                        <p className="text-[10px] text-blue-700/80 font-medium mt-0.5">Credit/Debit card POS</p>
                      </div>
                      <div className="space-y-1 pt-1 border-t border-blue-100/60">
                        <div className="flex justify-between text-[10px] font-bold text-blue-800">
                          <span>Share</span>
                          <span className="font-mono">{cardPct}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-blue-100/60 rounded-full overflow-hidden">
                          <div className="h-full bg-blue-500 rounded-full transition-all duration-500" style={{ width: `${cardPct}%` }}></div>
                        </div>
                      </div>
                    </div>

                    {/* Bank Transfers */}
                    <div className="bg-purple-50/40 border border-purple-100/80 p-4 rounded-xl flex flex-col justify-between shadow-2xs hover:shadow-sm transition">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full bg-purple-500"></span>
                          <p className="text-[11px] font-bold text-purple-800 uppercase tracking-wider">Bank Transfers</p>
                        </div>
                        <div className="h-7 w-7 bg-purple-100/70 text-purple-700 rounded-lg flex items-center justify-center">
                          <Building className="h-3.5 w-3.5" />
                        </div>
                      </div>
                      <div className="my-2.5">
                        <h4 className="text-lg font-extrabold text-purple-950 font-mono">
                          LKR {bank.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </h4>
                        <p className="text-[10px] text-purple-700/80 font-medium mt-0.5">Direct deposits & online wire</p>
                      </div>
                      <div className="space-y-1 pt-1 border-t border-purple-100/60">
                        <div className="flex justify-between text-[10px] font-bold text-purple-800">
                          <span>Share</span>
                          <span className="font-mono">{bankPct}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-purple-100/60 rounded-full overflow-hidden">
                          <div className="h-full bg-purple-500 rounded-full transition-all duration-500" style={{ width: `${bankPct}%` }}></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 3. Extras Earnings Breakdown & Booking Volume */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Extra Nights Earnings */}
            <div className="bg-white border border-teal-100/80 p-4 rounded-xl shadow-2xs flex items-center justify-between bg-teal-50/20">
              <div>
                <p className="text-[10px] font-bold text-teal-800 uppercase tracking-wider">Extra Nights</p>
                <h4 className="text-base font-extrabold text-teal-950 font-mono mt-0.5">
                  LKR {Number(accountantStats?.extraNightsRevenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h4>
                <p className="text-[10px] text-teal-700 font-medium">Additional stay extensions</p>
              </div>
              <div className="h-8 w-8 bg-teal-100 text-teal-700 rounded-lg flex items-center justify-center">
                <Moon className="h-4 w-4" />
              </div>
            </div>

            {/* Extra/One Person Earnings */}
            <div className="bg-white border border-indigo-100/80 p-4 rounded-xl shadow-2xs flex items-center justify-between bg-indigo-50/20">
              <div>
                <p className="text-[10px] font-bold text-indigo-800 uppercase tracking-wider">Extra Person Charges</p>
                <h4 className="text-base font-extrabold text-indigo-950 font-mono mt-0.5">
                  LKR {Number(accountantStats?.extraPaxRevenue || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h4>
                <p className="text-[10px] text-indigo-700 font-medium">Extra guest/mattress fees</p>
              </div>
              <div className="h-8 w-8 bg-indigo-100 text-indigo-700 rounded-lg flex items-center justify-center">
                <UserPlus className="h-4 w-4" />
              </div>
            </div>

            {/* Total Bookings */}
            <div className="bg-white border border-slate-100 p-4 rounded-xl shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Bookings</p>
                <h4 className="text-base font-extrabold text-slate-900 mt-0.5">{accountantStats?.totalBookings || 0}</h4>
                <p className="text-[10px] text-slate-400 font-medium">Confirmed reservations</p>
              </div>
              <div className="h-8 w-8 bg-slate-50 text-slate-600 rounded-lg flex items-center justify-center">
                <Calendar className="h-4 w-4" />
              </div>
            </div>

            {/* Total Nights */}
            <div className="bg-white border border-slate-100 p-4 rounded-xl shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Nights</p>
                <h4 className="text-base font-extrabold text-slate-900 mt-0.5">{accountantStats?.totalNights || 0} <span className="text-xs font-semibold text-slate-500">Nights</span></h4>
                <p className="text-[10px] text-slate-400 font-medium">Across all stays</p>
              </div>
              <div className="h-8 w-8 bg-slate-50 text-slate-600 rounded-lg flex items-center justify-center">
                <Bed className="h-4 w-4" />
              </div>
            </div>

            {/* Total Discounts */}
            <div className="bg-white border border-slate-100 p-4 rounded-xl shadow-2xs flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Discounts</p>
                <h4 className="text-base font-extrabold text-rose-600 mt-0.5">
                  LKR {Number(accountantStats?.totalDiscounts || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </h4>
                <p className="text-[10px] text-slate-400 font-medium">Approved reductions</p>
              </div>
              <div className="h-8 w-8 bg-rose-50 text-rose-600 rounded-lg flex items-center justify-center">
                <Tag className="h-4 w-4" />
              </div>
            </div>
          </div>

          {/* Breakdown Visual Chart + Handover Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Visual Chart: Bookings by Type */}
            <div className="bg-white border border-slate-100 rounded-2xl shadow-sm p-6 space-y-5 lg:col-span-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <PieChart className="h-4.5 w-4.5 text-emerald-600" /> Bookings by Type Breakdown
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">Channel distribution & source volume</p>
                </div>
                <span className="text-xs font-bold bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg">
                  Total: {accountantStats?.totalBookings || 0} Bookings
                </span>
              </div>

              {/* Chart Visual Progress Bars */}
              <div className="space-y-4 pt-2">
                {(() => {
                  const dist = accountantStats?.bookingTypeDistribution || {};
                  const total = accountantStats?.totalBookings || 1;
                  const entries = Object.entries(dist);
                  
                  const colorMap = {
                    'Direct': { bar: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
                    'Booking.com': { bar: 'bg-blue-500', badge: 'bg-blue-50 text-blue-800 border-blue-200' },
                    'Airbnb': { bar: 'bg-rose-500', badge: 'bg-rose-50 text-rose-800 border-rose-200' },
                    'Walk-in': { bar: 'bg-amber-500', badge: 'bg-amber-50 text-amber-800 border-amber-200' }
                  };

                  return entries.map(([type, count]) => {
                    const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
                    const style = colorMap[type] || { bar: 'bg-teal-500', badge: 'bg-teal-50 text-teal-800 border-teal-200' };

                    return (
                      <div key={type} className="space-y-1.5">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-bold text-slate-700 flex items-center gap-2">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${style.badge}`}>
                              {type}
                            </span>
                          </span>
                          <span className="font-bold text-slate-800 font-mono">
                            {count} bookings <span className="text-slate-400 font-normal">({percentage}%)</span>
                          </span>
                        </div>
                        <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex">
                          <div 
                            className={`h-full ${style.bar} rounded-full transition-all duration-500`}
                            style={{ width: `${Math.max(percentage, count > 0 ? 3 : 0)}%` }}
                          ></div>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>

            {/* Handover Approvals Card */}
            <div className="bg-white border border-slate-100 rounded-2xl shadow-sm p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <CheckCircle className="h-4.5 w-4.5 text-emerald-600" /> Pending Handover Approvals
              </h3>
              
              {pendingHandovers.length > 0 ? (
                <div className="space-y-3">
                  <div className="bg-amber-50/60 border border-amber-100/80 rounded-xl p-4 space-y-3">
                    <p className="text-xs text-amber-800 font-semibold">
                      You have <span className="font-bold">{pendingHandovers.length}</span> pending shift handover transaction(s) waiting for accountant reconciliation.
                    </p>
                    <button
                      onClick={() => navigate('/handover')}
                      className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-2 px-3 rounded-xl text-xs transition uppercase tracking-wide cursor-pointer text-center"
                    >
                      Review & Reconcile Now
                    </button>
                  </div>
                </div>
              ) : (
                <div className="border border-slate-100 rounded-xl p-6 text-center text-slate-400 font-bold text-xs">
                  No pending shift handovers waiting for approval.
                </div>
              )}

              <div className="pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Quick Navigation</h4>
                <div className="space-y-1.5 text-xs font-semibold text-slate-600">
                  <button 
                    onClick={() => navigate('/reports')} 
                    className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 transition cursor-pointer text-left"
                  >
                    <span>View Financial Reports</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                  <button 
                    onClick={() => navigate('/handover')} 
                    className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 transition cursor-pointer text-left"
                  >
                    <span>Shift Handover Logs</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Room-Wise Income & Occupancy Analytics Section */}
          <RoomIncomeAnalytics currentProperty={currentProperty} />
        </div>
      )}
    </div>
  );
};

export default Dashboard;
