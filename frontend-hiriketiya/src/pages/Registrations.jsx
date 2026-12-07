import React, { useState, useEffect } from 'react';
import { toPng } from 'html-to-image';
import logoImg from '../assets/logo.jpeg';
import deluxeRoomImg from '../assets/deluxe_room.png';
import suiteRoomImg from '../assets/suite_room.png';
import standardRoomImg from '../assets/standard_room.png';
import budgetRoomImg from '../assets/budget_room.png';
import { useAuth } from '../context/AuthContext';
import { useModal } from '../context/ModalContext';
import { 
  Eye, 
  EyeOff, 
  CheckCircle, 
  Plus, 
  QrCode, 
  Search, 
  ShieldCheck,
  ChevronLeft, 
  ChevronRight, 
  Loader, 
  AlertCircle,
  User,
  Calendar,
  Phone,
  Globe,
  FileText,
  MapPin,
  Check,
  Download,
  FileDown,
  X,
  Share2,
  Printer,
  Receipt,
  Image as ImageIcon,
  ArrowRight,
  MessageSquare,
  Pencil,
  Save,
  Trash2,
  Tag,
  Upload
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AdvanceReceiptPrint from '../components/AdvanceReceiptPrint';
import SplitPaymentSection from '../components/SplitPaymentSection';

const API_BASE = import.meta.env.VITE_API_BASE_URL || `http://${window.location.hostname}:8080/api`;

const getPhotoUrl = (path) => {
  if (!path) return null;
  if (path.startsWith('data:') || path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const baseUrl = API_BASE.replace(/\/api\/?$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl}${cleanPath}`;
};

const cleanRoomNumber = (val) => {
  if (!val) return '';
  return String(val)
    .replace(/^Room\s*-?/i, '')
    .replace(/^-+/, '')
    .trim();
};

const getSlipStorageKey = (booking, registration) => {
  if (booking?.bookingNumber && String(booking.bookingNumber).trim() !== '') {
    return `booking_${String(booking.bookingNumber).trim()}`;
  }
  if (booking?.id) {
    return `booking_id_${booking.id}`;
  }
  if (registration?.id) {
    return `reg_${registration.id}`;
  }
  return '';
};

const BANK_ACCOUNTS = {
  USD_PB: {
    key: 'USD_PB',
    label: "USD ($) - People's Bank (Acc: 288402130016448)",
    currency: 'USD',
    bankName: "People's Bank",
    companyName: "Serene Villa",
    accountHolder: "Serene Villa Hiriketiya",
    accountNumber: "288402130016448",
    branch: "Kudawella",
    swiftCode: "PSBKLKLX",
    hotline: "+94 70 499 8787"
  },
  LKR_PB_COMPANY: {
    key: 'LKR_PB_COMPANY',
    label: "LKR 1 - Serene Villa (pvt)LTD (People's Bank - Acc: 288100190017275)",
    currency: 'LKR',
    bankName: "People's Bank",
    companyName: "Serene Villa (pvt)LTD",
    accountHolder: "Serene Villa (pvt)LTD",
    accountNumber: "288100190017275",
    branch: "Kudawella",
    swiftCode: "PSBKLKLX",
    hotline: "+94 70 499 8787"
  },
  LKR_SB: {
    key: 'LKR_SB',
    label: "LKR 2 - Sampath Bank (Acc: 521630000106)",
    currency: 'LKR',
    bankName: "Sampath Bank",
    companyName: "Serene Villa",
    accountHolder: "Serene Villa",
    accountNumber: "521630000106",
    branch: "Dickwella (216)",
    bankCode: "7278",
    branchCode: "216",
    swiftCode: "BSAMLKLX",
    hotline: "+94 70 499 8787"
  },
  LKR_PB_PERSONAL: {
    key: 'LKR_PB_PERSONAL',
    label: "LKR 3 - D.W.C Prasad (People's Bank - Acc: 288100186167023)",
    currency: 'LKR',
    bankName: "People's Bank",
    companyName: "Serene Villa",
    accountHolder: "D.W.C Prasad",
    accountNumber: "288100186167023",
    branch: "Kudawella",
    swiftCode: "PSBKLKLX",
    hotline: "+94 70 499 8787"
  },
  EUR_SB: {
    key: 'EUR_SB',
    label: "EUR (€) - Sampath Bank (Acc: 521630000114)",
    currency: 'EUR',
    bankName: "Sampath Bank (EURO)",
    companyName: "Thasara Architectural Design and Construction",
    accountHolder: "Thasara Architectural Design and Construction",
    accountNumber: "521630000114",
    branch: "Dickwella",
    swiftCode: "BSAMLKLX",
    hotline: "+94 70 499 8787"
  },
  AUD_SB: {
    key: 'AUD_SB',
    label: "AUD ($) - Sampath Bank (Acc: 521630000092)",
    currency: 'AUD',
    bankName: "Sampath Bank (AUD)",
    companyName: "Thasara Architectural Design and Construction",
    accountHolder: "Thasara Architectural Design and Construction",
    accountNumber: "521630000092",
    branch: "Dickwella",
    swiftCode: "BSAMLKLX",
    hotline: "+94 70 499 8787"
  }
};

const ROOM_TEMPLATES = {
  'Deluxe Room': {
    image: deluxeRoomImg,
    occupancy: '2 Adults',
    features: ['AC', 'Free Wi-Fi', 'King Bed', 'Ocean/Balcony View', 'Minibar', 'Hot Water']
  },
  'Suite Room': {
    image: suiteRoomImg,
    occupancy: '3 Adults',
    features: ['Private Plunge Pool', 'Ocean View', 'King Bed', 'Free Wi-Fi', 'Lounge Area', 'AC']
  },
  'Standard Room': {
    image: standardRoomImg,
    occupancy: '2 Adults',
    features: ['AC', 'Free Wi-Fi', 'Queen Bed', 'Garden View', 'Hot Water']
  },
  'Budget Room': {
    image: budgetRoomImg,
    occupancy: '2 Adults',
    features: ['AC', 'Free Wi-Fi', 'Queen Bed', 'Hot Water']
  }
};

const getBankKeyForCurrency = (curr) => {
  const c = (curr || '').toUpperCase();
  if (c === 'EUR') return 'EUR_SB';
  if (c === 'AUD') return 'AUD_SB';
  if (c === 'LKR') return 'LKR_PB_COMPANY';
  return 'USD_PB';
};

const getBookingCurrency = (booking, reg = null, form = null) => {
  if (booking?.currency) {
    const c = booking.currency.toUpperCase();
    if (['LKR', 'USD', 'EUR', 'AUD', 'GBP'].includes(c)) return c;
  }
  if (booking?.roomPrices) {
    try {
      const parsed = typeof booking.roomPrices === 'string' ? JSON.parse(booking.roomPrices) : booking.roomPrices;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const itemWithCurr = parsed.find(item => item.currency);
        if (itemWithCurr && itemWithCurr.currency) return itemWithCurr.currency.toUpperCase();
      }
    } catch (e) {}
  }
  if (booking?.tableCurrency) return booking.tableCurrency.toUpperCase();
  if (form?.currencyCode) return form.currencyCode.toUpperCase();
  if (reg?.currency) return reg.currency.toUpperCase();
  const isForeign = (reg?.country && reg.country.toLowerCase() !== 'sri lanka') || (reg?.nationality && reg.nationality.toLowerCase() !== 'sri lankan');
  return isForeign ? 'USD' : 'LKR';
};

const formatLocalDate = (dateInput) => {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput).split('T')[0];
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const Registrations = () => {
  const { user, currentProperty } = useAuth();
  const { showConfirm, showAlert } = useModal();
  const navigate = useNavigate();
  const isAdmin = user.role === 'ADMIN';
  const isFrontOfficer = user.role === 'FRONT_OFFICER';

  const getVisiblePayments = (paymentList) => {
    if (isFrontOfficer) {
      return paymentList.filter(p => !p.isHiddenFromFrontOffice);
    }
    return paymentList;
  };

  const receiptRef = React.useRef(null);
  const [forceReceiptLkr, setForceReceiptLkr] = useState(false);

  // State
  const [registrations, setRegistrations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [allPayments, setAllPayments] = useState([]);
  const [selectedReg, setSelectedReg] = useState(null);
  const [selectedBookingId, setSelectedBookingId] = useState(null);

  // Helper to reliably find all bookings for a registration/guest
  const getAllBookingsForReg = (reg) => {
    if (!reg) return [];
    const cleanPassport = (reg.passportNumber || '').replace(/^SV-?/i, '').trim().toLowerCase();
    const cleanRegNum = (reg.bookingNumber || '').trim().toLowerCase();
    const cleanGuestName = (reg.guestName || '')
      .replace(/^(mr|mrs|ms|dr|prof)\.?\s*/i, '')
      .replace(/^mr\s*\/\s*mrs\s*/i, '')
      .trim().toLowerCase();
    const cleanPhone = (reg.whatsappNumber || reg.whatsAppNumber || reg.phone || '').replace(/\D/g, '');
    const cleanEmail = (reg.email || '').trim().toLowerCase();

    const matched = [];
    const seenBookingIds = new Set();

    (bookings || []).forEach(b => {
      if (!b || !b.id || seenBookingIds.has(b.id)) return;
      const bNum = (b.bookingNumber || '').trim().toLowerCase();
      const bName = (b.guestName || '')
        .replace(/^(mr|mrs|ms|dr|prof)\.?\s*/i, '')
        .replace(/^mr\s*\/\s*mrs\s*/i, '')
        .trim().toLowerCase();
      const bEmail = (b.email || '').trim().toLowerCase();
      
      const isDirectLink = b.guestRegistrationId && b.guestRegistrationId === reg.id;
      const isNumMatch = bNum && (bNum === cleanRegNum || bNum === cleanPassport);
      const isVerifiedGuestMatch = cleanGuestName && bName && cleanGuestName === bName && (
        (cleanEmail && bEmail && cleanEmail === bEmail) ||
        (cleanPhone && cleanPhone.length >= 6)
      );

      if (isDirectLink || isNumMatch || isVerifiedGuestMatch) {
        seenBookingIds.add(b.id);
        matched.push(b);
      }
    });

    if (cleanPhone && cleanPhone.length >= 6) {
      const siblingRegs = (registrations || []).filter(r => {
        if (!r || r.id === reg.id) return false;
        const rPhone = (r.whatsappNumber || r.whatsAppNumber || r.phone || '').replace(/\D/g, '');
        const rName = (r.guestName || '').replace(/^(mr|mrs|ms|dr|prof)\.?\s*/i, '').trim().toLowerCase();
        return rPhone === cleanPhone && rName === cleanGuestName;
      });

      siblingRegs.forEach(sib => {
        const sibPass = (sib.passportNumber || '').replace(/^SV-?/i, '').trim().toLowerCase();
        const sibNum = (sib.bookingNumber || '').trim().toLowerCase();
        (bookings || []).forEach(b => {
          if (!b || !b.id || seenBookingIds.has(b.id)) return;
          const bNum = (b.bookingNumber || '').trim().toLowerCase();
          if (b.guestRegistrationId === sib.id || (bNum && (bNum === sibPass || bNum === sibNum))) {
            seenBookingIds.add(b.id);
            matched.push(b);
          }
        });
      });
    }

    return matched.sort((a, b) => {
      const d1 = a.checkInDate || '';
      const d2 = b.checkInDate || '';
      if (d1 && d2) return d1.localeCompare(d2);
      return (a.id || 0) - (b.id || 0);
    });
  };

  // Cross-reference booking for row display with candidate ranking (prioritizes real manual reservations over auto-drafts)
  const getBookingForReg = (regId) => {
    if (!regId) return null;
    const targetReg = registrations.find(r => r.id === regId) || (selectedReg?.id === regId ? selectedReg : null);
    if (!targetReg) return null;

    const cleanRegName = (targetReg.guestName || '')
      .replace(/^(mr|mrs|ms|dr|prof)\.?\s*/i, '')
      .replace(/^mr\s*\/\s*mrs\s*/i, '')
      .trim().toLowerCase();

    const cleanRegEmail = (targetReg.email || '').trim().toLowerCase();
    const cleanRegPhone = (targetReg.whatsappNumber || targetReg.whatsAppNumber || targetReg.phone || '').replace(/\D/g, '');

    // 1. Exact match by registration bookingNumber
    if (targetReg.bookingNumber && !targetReg.bookingNumber.includes('/')) {
      const cleanTargetNum = targetReg.bookingNumber.trim().toLowerCase();
      const directMatch = bookings.find(b => b.bookingNumber && !b.bookingNumber.includes('/') && b.bookingNumber.trim().toLowerCase() === cleanTargetNum);
      if (directMatch) return directMatch;
    }

    // 2. Exact match by passportNumber (e.g. SV-D-420 -> D-420)
    const cleanPassportNum = (targetReg.passportNumber || '').replace(/^SV-?/i, '').trim().toLowerCase();
    if (cleanPassportNum && cleanPassportNum !== 'undefined' && cleanPassportNum !== 'null') {
      const passMatch = bookings.find(b => b.bookingNumber && !b.bookingNumber.includes('/') && b.bookingNumber.trim().toLowerCase() === cleanPassportNum);
      if (passMatch) return passMatch;
    }

    // 3. Match by explicit guestRegistrationId link
    const idMatch = bookings.find(b => b.guestRegistrationId === regId && (!b.bookingNumber || !b.bookingNumber.includes('/')));
    if (idMatch) return idMatch;

    return null;
  };

  const getExtraBookingsForReg = (reg) => {
    if (!reg) return [];
    const baseB = getBookingForReg(reg.id);
    const baseBNum = baseB?.bookingNumber ? baseB.bookingNumber.split('/')[0] : (reg.bookingNumber ? reg.bookingNumber.split('/')[0] : null);
    const cleanPassport = (reg.passportNumber || '').replace(/^SV-?/i, '').trim().toLowerCase();
    const cleanGuestName = (reg.guestName || '').trim().toLowerCase();

    return bookings.filter(b => {
      if (!b || !b.bookingNumber || !b.bookingNumber.includes('/')) return false;
      const hasRegMatch = b.guestRegistrationId === reg.id;
      const hasPrefixMatch = baseBNum && b.bookingNumber.startsWith(baseBNum + '/');
      const hasPassportMatch = cleanPassport && cleanPassport !== 'undefined' && b.bookingNumber.toLowerCase().startsWith(cleanPassport + '/');
      const hasNameMatch = cleanGuestName && b.guestName && b.guestName.trim().toLowerCase() === cleanGuestName;
      return hasRegMatch || hasPrefixMatch || hasPassportMatch || hasNameMatch;
    });
  };
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(''); // Empty means 'All'
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showQr, setShowQr] = useState(false);
  const [customHost, setCustomHost] = useState(() => window.location.hostname);


  // Top Scrollbar Synchronization Refs & State
  const topScrollRef = React.useRef(null);
  const tableContainerRef = React.useRef(null);
  const tableRef = React.useRef(null);
  const [tableWidth, setTableWidth] = useState(0);
  const [isScrollable, setIsScrollable] = useState(false);

  const handleTopScroll = () => {
    if (topScrollRef.current && tableContainerRef.current) {
      tableContainerRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    }
  };

  const handleTableScroll = () => {
    if (topScrollRef.current && tableContainerRef.current) {
      topScrollRef.current.scrollLeft = tableContainerRef.current.scrollLeft;
    }
  };

  const checkScrollability = () => {
    if (tableContainerRef.current && tableRef.current) {
      const scrollable = tableRef.current.scrollWidth > tableContainerRef.current.clientWidth;
      setIsScrollable(scrollable);
      setTableWidth(tableRef.current.scrollWidth);
    }
  };

  useEffect(() => {
    checkScrollability();
    const timer = setTimeout(checkScrollability, 300);
    return () => clearTimeout(timer);
  }, [registrations]);

  useEffect(() => {
    window.addEventListener('resize', checkScrollability);
    return () => window.removeEventListener('resize', checkScrollability);
  }, []);

  const [showRoomSelector, setShowRoomSelector] = useState(false);
  const [rooms, setRooms] = useState([]);

  const fetchRooms = async () => {
    try {
      const res = await fetch(`${API_BASE}/rooms?propertyId=2`);
      if (res.ok) {
        const data = await res.json();
        const mapped = data.map(r => {
          let img = r.image;
          if (r.roomType.toLowerCase().includes('deluxe')) img = deluxeRoomImg;
          else if (r.roomType.toLowerCase().includes('suite')) img = suiteRoomImg;
          else if (r.roomType.toLowerCase().includes('standard')) img = standardRoomImg;
          else if (r.roomType.toLowerCase().includes('budget')) img = budgetRoomImg;
          return { ...r, image: img };
        });
        setRooms(mapped);
      }
    } catch (err) {
      console.error('Error fetching rooms:', err);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  const uniqueRoomTypes = Array.from(new Set(rooms.map(r => r.roomType)));
  const defaultRoomType = uniqueRoomTypes.length > 0 ? uniqueRoomTypes[0] : '';

  const getRoomTypeDetails = (type) => {
    if (!type) return null;
    if (ROOM_TEMPLATES[type]) return ROOM_TEMPLATES[type];
    const match = rooms.find(r => r.roomType === type);
    if (match) {
      return {
        image: match.images && match.images.length > 0 ? match.images[0] : match.image,
        occupancy: type.toLowerCase().includes('suite') ? '3 Adults' : '2 Adults',
        features: match.facilities || []
      };
    }
    return null;
  };

  // Booking Form State for selected guest
  const [bookingForm, setBookingForm] = useState({
    roomType: defaultRoomType,
    room: '',
    bookingType: 'Direct',
    bookingNumber: '',
    boardBasis: 'Room Only',
    remarks: '',
    amount: '',
    paymentStatus: 'Pending',
    registrationStatus: 'Pending'
  });
  const [sidebarAllocatedRooms, setSidebarAllocatedRooms] = useState([]);
  const [isSidebarRoomDropdownOpen, setIsSidebarRoomDropdownOpen] = useState(false);

  const getRoomsForBooking = (booking) => {
    if (!booking) return [];
    if (booking.roomPrices) {
      try {
        const parsed = JSON.parse(booking.roomPrices);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    if (booking.roomNumber) {
      const roomNums = booking.roomNumber.split(',').map(r => r.trim()).filter(Boolean);
      const numRooms = roomNums.length || 1;
      const curr = getBookingCurrency(booking);
      const exRate = parseFloat(booking.exchangeRate || 1) || 1;
      
      let total = parseFloat(booking.totalAmount || booking.amount || 0);
      if (curr === 'USD' && total > 20000 && exRate > 1) {
        total = total / exRate;
      }

      return roomNums.map(cleanNum => {
        const matchedRoom = rooms.find(room => cleanRoomNumber(room.roomNumber) === cleanRoomNumber(cleanNum));
        return {
          roomType: matchedRoom ? matchedRoom.roomType : (booking.roomType || 'Room'),
          roomNumber: cleanRoomNumber(cleanNum),
          price: (total / numRooms).toFixed(2)
        };
      });
    }
    return [];
  };

  const [updatingBooking, setUpdatingBooking] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [isEditingBooking, setIsEditingBooking] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [selectedSlipPreview, setSelectedSlipPreview] = useState(null);
  const [allBankSlips, setAllBankSlips] = useState(() => {
    try {
      const saved = localStorage.getItem('serene_bank_slips');
      if (!saved) return {};
      const parsed = JSON.parse(saved);
      // Clean legacy raw integer keys (like "1", "2") that cause cross-contamination
      const cleaned = {};
      Object.keys(parsed).forEach(k => {
        if (k.startsWith('booking_') || k.startsWith('reg_')) {
          cleaned[k] = parsed[k];
        }
      });
      return cleaned;
    } catch (e) {
      return {};
    }
  });

  // Fetch bank slips from Backend DB on mount / focus
  const fetchDbBankSlips = async () => {
    try {
      const res = await fetch(`${API_BASE}/bank-slips?propertyId=${currentProperty?.id || 2}`);
      if (res.ok) {
        const dbSlips = await res.json();
        const grouped = {};
        dbSlips.forEach(s => {
          if (!s.bookingKey) return;
          if (!grouped[s.bookingKey]) grouped[s.bookingKey] = [];
          grouped[s.bookingKey].push({
            id: s.id,
            dbId: s.id,
            bankKey: s.bankKey,
            paidDate: s.paidDate,
            paymentType: s.paymentType,
            slipUrl: s.slipUrl,
            fileName: s.fileName || 'bank_slip.png',
            createdAt: s.createdAt
          });
        });
        setAllBankSlips(grouped);
        try {
          localStorage.setItem('serene_bank_slips', JSON.stringify(grouped));
        } catch (e) {}
      }
    } catch (e) {
      console.warn('Could not fetch slips from DB, using cached', e);
    }
  };

  useEffect(() => {
    fetchDbBankSlips();
  }, []);

  // Bank Slip Upload state
  const [bankSlipForm, setBankSlipForm] = useState({
    bankKey: 'USD_PB',
    paidDate: new Date().toISOString().split('T')[0],
    paymentType: 'Advance Payment',
    slipUrl: '',
    fileName: ''
  });

  const handleSaveBankSlip = async (e, bookingKey, assocBooking, assocReg) => {
    e.preventDefault();
    if (!bookingKey) {
      await showAlert({
        title: 'Selection Required',
        message: 'Please select a registration or booking first.',
        type: 'warning'
      });
      return;
    }
    if (!bankSlipForm.slipUrl) {
      await showAlert({
        title: 'File Required',
        message: 'Please select a payment slip file (Image / PDF) to upload.',
        type: 'warning'
      });
      return;
    }

    const keyStr = String(bookingKey);
    const currentSlips = allBankSlips[keyStr] || [];
    
    // Save to Backend DB
    let savedDbId = Date.now();
    try {
      const dbPayload = {
        bookingKey: keyStr,
        bookingId: assocBooking?.id || null,
        guestRegistrationId: assocReg?.id || null,
        bankKey: bankSlipForm.bankKey,
        paidDate: bankSlipForm.paidDate,
        paymentType: bankSlipForm.paymentType,
        slipUrl: bankSlipForm.slipUrl,
        fileName: bankSlipForm.fileName || 'bank_slip.png',
        propertyId: currentProperty?.id || 2
      };
      const dbRes = await fetch(`${API_BASE}/bank-slips`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dbPayload)
      });
      if (dbRes.ok) {
        const savedData = await dbRes.json();
        if (savedData?.id) savedDbId = savedData.id;
      }
    } catch (dbErr) {
      console.warn('DB Bank Slip save fallback to local:', dbErr);
    }

    const newSlip = {
      id: savedDbId,
      dbId: savedDbId,
      bankKey: bankSlipForm.bankKey,
      paidDate: bankSlipForm.paidDate,
      paymentType: bankSlipForm.paymentType,
      slipUrl: bankSlipForm.slipUrl,
      fileName: bankSlipForm.fileName || 'bank_slip.png',
      createdAt: new Date().toISOString()
    };

    const updated = {
      ...allBankSlips,
      [keyStr]: [newSlip, ...currentSlips]
    };

    setAllBankSlips(updated);
    try {
      localStorage.setItem('serene_bank_slips', JSON.stringify(updated));
    } catch (err) {
      console.error('LocalStorage save error', err);
    }

    setBankSlipForm({
      bankKey: 'USD_PB',
      paidDate: new Date().toISOString().split('T')[0],
      paymentType: 'Advance Payment',
      slipUrl: '',
      fileName: ''
    });
    await showAlert({
      title: 'Slip Uploaded',
      message: 'Bank Payment Slip uploaded and saved successfully!',
      type: 'success'
    });
  };

  const handleDeleteBankSlip = async (bookingKey, slipId) => {
    const confirmed = await showConfirm({
      title: 'Delete Bank Slip?',
      message: 'Are you sure you want to remove this attached bank slip?',
      confirmText: 'Yes, Remove',
      cancelText: 'Cancel',
      isDanger: true
    });
    if (!confirmed) return;

    // Delete from DB if valid id
    try {
      await fetch(`${API_BASE}/bank-slips/${slipId}`, { method: 'DELETE' });
    } catch (e) {}

    const keyStr = String(bookingKey);
    const currentSlips = allBankSlips[keyStr] || [];
    const updatedSlips = currentSlips.filter(s => s.id !== slipId && s.dbId !== slipId);
    const updated = {
      ...allBankSlips,
      [keyStr]: updatedSlips
    };
    setAllBankSlips(updated);
    try {
      localStorage.setItem('serene_bank_slips', JSON.stringify(updated));
    } catch (e) {}
  };

  // Reload bank slips whenever window gains focus or storage event
  useEffect(() => {
    const loadSlips = () => {
      try {
        const saved = localStorage.getItem('serene_bank_slips');
        if (saved) {
          const parsed = JSON.parse(saved);
          const cleaned = {};
          Object.keys(parsed).forEach(k => {
            if (k.startsWith('booking_') || k.startsWith('reg_')) {
              cleaned[k] = parsed[k];
            }
          });
          setAllBankSlips(cleaned);
        }
        fetchDbBankSlips();
      } catch (e) {}
    };
    window.addEventListener('focus', loadSlips);
    window.addEventListener('storage', loadSlips);
    return () => {
      window.removeEventListener('focus', loadSlips);
      window.removeEventListener('storage', loadSlips);
    };
  }, []);


  // Unified Payment State
  const [advancePayments, setAdvancePayments] = useState([]);
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentTab, setPaymentTab] = useState('ADVANCE'); // 'ADVANCE' | 'FULL'
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    currencyCode: 'LKR',
    exchangeRate: 1,
    paymentMethod: 'Cash',
    cardFee: '',
    otherCharges: '',
    referenceNumber: '',
    remarks: '',
    paymentDate: new Date().toISOString().split('T')[0],
    slipPath: ''
  });
  const [isSplitPayment, setIsSplitPayment] = useState(false);
  const [splitRows, setSplitRows] = useState([
    { paymentMethod: 'Cash', amountInCurrency: '', cardFee: '', referenceNumber: '' },
    { paymentMethod: 'Card', amountInCurrency: '', cardFee: '', referenceNumber: '' }
  ]);
  const [receiptData, setReceiptData] = useState(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [selectedPaymentForReceipt, setSelectedPaymentForReceipt] = useState(null);
  const [pendingChargeDeletionIds, setPendingChargeDeletionIds] = useState([]);
  const [subBookingPayments, setSubBookingPayments] = useState([]);
  const [chargeDeleteModal, setChargeDeleteModal] = useState({ open: false, booking: null, reason: '', submitting: false });

  const fetchPendingChargeDeletions = async () => {
    try {
      const res = await fetch(`${API_BASE}/charges/delete-requests?status=PENDING`);
      if (res.ok) {
        const data = await res.json();
        setPendingChargeDeletionIds((Array.isArray(data) ? data : []).map(r => r.bookingId));
      }
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    fetchPendingChargeDeletions();
  }, []);

  const [showOtherOptions, setShowOtherOptions] = useState(false);
  const [showExtraNightModal, setShowExtraNightModal] = useState(false);
  const [showExtraPersonModal, setShowExtraPersonModal] = useState(false);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  
  const [isExtraNightRoomDropdownOpen, setIsExtraNightRoomDropdownOpen] = useState(false);
  const [isExtraPersonRoomDropdownOpen, setIsExtraPersonRoomDropdownOpen] = useState(false);

  const [extraNightForm, setExtraNightForm] = useState({
    amount: '',
    currencyCode: 'USD',
    paymentMethod: 'Cash',
    remarks: '',
    room: '',
    allocatedRooms: [],
    checkInDate: '',
    checkOutDate: '',
    numberOfNights: 1
  });

  const [extraPersonForm, setExtraPersonForm] = useState({
    amount: '',
    currencyCode: 'USD',
    paymentMethod: 'Cash',
    remarks: '',
    room: '',
    allocatedRooms: []
  });

  const [discountForm, setDiscountForm] = useState({
    amount: '',
    currencyCode: 'USD',
    remarks: ''
  });

  const pageSize = 8;

  // Auto-print ref — set to true to trigger print when receipt modal opens
  const autoPrintRef = React.useRef(false);

  // Print only the receipt content.
  const printReceiptOnly = () => {
    console.log("receiptRef.current:", receiptRef.current);
    console.log("receiptData / invoiceData:", receiptData);

    if (!receiptData) {
      console.warn("Print blocked: receiptData is null or empty");
      return;
    }
    if (!receiptRef.current) {
      console.warn("Print blocked: receiptRef.current is null or empty");
      return;
    }
    window.print();
  };

  // Auto-print when receipt modal opens
  useEffect(() => {
    if (showReceiptModal && receiptData && autoPrintRef.current) {
      autoPrintRef.current = false;
      // Small delay to allow modal to render before printing
      const t = setTimeout(() => printReceiptOnly(), 400);
      return () => clearTimeout(t);
    }
  }, [showReceiptModal, receiptData]);

  // 1. Debounce Search logic
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(0); // Reset page to first page on search
    }, 500);
    return () => clearTimeout(timer);
  }, [search]);

  // Reset page when status filter changes
  const handleStatusFilterChange = (val) => {
    setStatusFilter(val);
    setPage(0);
  };

  // 2. Fetch Registrations and Bookings from Backend
  const fetchRegistrations = async () => {
    setLoading(true);
    setError('');
    let fetchedBookings = [];
    try {
      // Fetch registrations for Property 2 (Hiriketiya)
      const regRes = await fetch(
        `${API_BASE}/guest-registrations?propertyId=2&search=${encodeURIComponent(debouncedSearch)}&status=${statusFilter}&role=${user.role}&source=QR&page=${page}&size=${pageSize}`
      );
      if (!regRes.ok) throw new Error('Failed to fetch registrations');
      const regData = await regRes.json();
      setRegistrations(regData.content);
      setTotalPages(regData.totalPages);
      setTotalElements(regData.totalElements);

      // Fetch all bookings for Property 2 to cross-reference allocation
      const bookingRes = await fetch(`${API_BASE}/bookings?propertyId=2`);
      if (bookingRes.ok) {
        const bookingData = await bookingRes.json();
        setBookings(bookingData);
        fetchedBookings = bookingData;
      }

      // Fetch all payments to accurately calculate payment statuses dynamically
      try {
        const payRes = await fetch(`${API_BASE}/payments?propertyId=${currentProperty?.id || 2}`);
        if (payRes.ok) {
          const payData = await payRes.json();
          setAllPayments(payData);
        }
      } catch (payErr) {}
    } catch (err) {
      if (err.message === 'Failed to fetch' || err.name === 'TypeError') {
        setError('Server is currently offline. Please ensure the backend server is running on port 8080 and try again.');
      } else {
        setError(err.message || 'An error occurred while loading registrations.');
      }
    } finally {
      setLoading(false);
    }
    return fetchedBookings;
  };

  useEffect(() => {
    fetchRegistrations();
  }, [debouncedSearch, statusFilter, page]);

  const fetchRegistrationsRef = React.useRef(fetchRegistrations);
  useEffect(() => {
    fetchRegistrationsRef.current = fetchRegistrations;
  }, [fetchRegistrations]);

  useEffect(() => {
    let wsUrl;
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
          fetchRegistrationsRef.current();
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

    return () => {
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
      clearTimeout(reconnectTimeout);
    };
  }, []);

  // Toggle Visibility (Admin Only)
  const handleToggleVisibility = async (reg, e) => {
    e.stopPropagation(); // Prevent opening details panel
    const endpoint = reg.isHiddenFromFrontOffice ? 'unhide' : 'hide';
    try {
      const response = await fetch(`${API_BASE}/guest-registrations/${reg.id}/${endpoint}`, {
        method: 'PUT'
      });
      if (response.ok) {
        fetchRegistrations();
        if (selectedReg && selectedReg.id === reg.id) {
          setSelectedReg({ ...selectedReg, isHiddenFromFrontOffice: !reg.isHiddenFromFrontOffice });
        }
      }
    } catch (err) {
      console.error('Failed to change visibility', err);
    }
  };

  // Delete Request Modal State for Staff (Front Office / Accountant)
  const [deleteRequestModal, setDeleteRequestModal] = useState({
    isOpen: false,
    registrationId: null,
    guestName: '',
    bookingRef: '',
    reason: '',
    submitting: false
  });

  // Delete Guest Registration (Admin & Front Office)
  const handleDeleteRegistration = async (id, customReg = null) => {
    const targetReg = customReg || registrations.find(r => r.id === id) || (selectedReg?.id === id ? selectedReg : null);
    const guestName = targetReg?.guestName || 'Guest';
    const bookingRef = (targetReg?.passportNumber || '').replace(/^SV-?/i, '') || `Reg #${id}`;

    // If Front Office / Non-Admin user: Open Delete Request Modal
    if (user.role !== 'ADMIN') {
      setDeleteRequestModal({
        isOpen: true,
        registrationId: id,
        guestName: guestName,
        bookingRef: bookingRef,
        reason: '',
        submitting: false
      });
      return;
    }

    // If Admin: Direct Delete with confirmation
    const isConfirmed = await showConfirm({
      title: "Delete Guest Registration?",
      message: `Are you sure you want to permanently delete registration for "${guestName}" (${bookingRef}) and all associated bookings/payments? This action cannot be undone.`,
      confirmText: "Yes, Delete",
      cancelText: "Cancel",
      isDanger: true
    });

    if (!isConfirmed) return;

    try {
      const response = await fetch(`${API_BASE}/guest-registrations/${id}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        toast.success("Guest registration and bookings deleted successfully");
        fetchRegistrations();
        if (selectedReg && selectedReg.id === id) {
          setSelectedReg(null);
        }
      } else {
        const errData = await response.json();
        showAlert({
          title: "Delete Failed",
          message: errData.message || "Failed to delete registration",
          type: "danger"
        });
      }
    } catch (err) {
      console.error('Failed to delete registration', err);
      showAlert({
        title: "Error",
        message: "An error occurred while deleting the registration",
        type: "danger"
      });
    }
  };

  const handleSubmitDeleteRequest = async (e) => {
    e.preventDefault();
    if (!deleteRequestModal.reason.trim()) {
      toast.error('Please enter a reason for deletion');
      return;
    }

    setDeleteRequestModal(prev => ({ ...prev, submitting: true }));
    try {
      const payload = {
        registrationId: deleteRequestModal.registrationId,
        guestName: deleteRequestModal.guestName,
        bookingRef: deleteRequestModal.bookingRef,
        reason: deleteRequestModal.reason.trim(),
        requestedBy: user.username || 'Front Office',
        propertyId: 2
      };

      const res = await fetch(`${API_BASE}/delete-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        toast.success('Delete request sent to Admin for approval!');
        setDeleteRequestModal({
          isOpen: false,
          registrationId: null,
          guestName: '',
          bookingRef: '',
          reason: '',
          submitting: false
        });
      } else {
        const data = await res.json();
        toast.error(data.message || 'Failed to submit delete request');
        setDeleteRequestModal(prev => ({ ...prev, submitting: false }));
      }
    } catch (err) {
      console.error('Error submitting delete request:', err);
      toast.error('Network error submitting delete request');
      setDeleteRequestModal(prev => ({ ...prev, submitting: false }));
    }
  };

  // Fetch Advance Payments
  const fetchAdvancePayments = async (bookingId) => {
    try {
      // Fetch ALL payments for this booking (advance + final)
      const res = await fetch(`${API_BASE}/payments/booking/${bookingId}?role=${user.role}`);
      if (res.ok) {
        const data = await res.json();
        setAdvancePayments(data);
      }
    } catch (err) {
      console.error('Error fetching payments', err);
    }
  };

  // Select Guest and Populate Booking Form
  const handleSelectGuest = async (reg, bookingId = null) => {
    setSelectedReg(reg);
    setSelectedSlipPreview(null);
    setBankSlipForm({
      bankKey: 'USD_PEOPLES_288402130016448',
      paymentType: 'Advance Payment',
      paidDate: new Date().toISOString().split('T')[0],
      slipUrl: '',
      fileName: ''
    });
    
    // Fetch full registration details containing base64 images in the background
    try {
      const detailRes = await fetch(`${API_BASE}/guest-registrations/${reg.id}`);
      if (detailRes.ok) {
        const fullReg = await detailRes.json();
        setSelectedReg(fullReg);
      }
    } catch (err) {
      console.error('Error fetching full registration details:', err);
    }
    
    const allRelatedBookings = getAllBookingsForReg(reg);
    let chosenBooking = null;
    if (bookingId) {
      chosenBooking = allRelatedBookings.find(b => b.id === bookingId);
    }
    if (!chosenBooking) {
      chosenBooking = allRelatedBookings[0] || getBookingForReg(reg.id);
    }
    
    if (chosenBooking) {
      setSelectedBookingId(chosenBooking.id);
      const parentAmt = (chosenBooking.totalAmount && chosenBooking.totalAmount > 0)
        ? chosenBooking.totalAmount
        : (reg.totalAmount && reg.totalAmount > 0 ? reg.totalAmount : '');

      const initialAllocatedRooms = getRoomsForBooking(chosenBooking);
      setSidebarAllocatedRooms(initialAllocatedRooms);

      setBookingForm({
        roomType: chosenBooking.roomType || reg.roomType || defaultRoomType,
        room: chosenBooking.roomNumber || reg.roomNumber || reg.room || '',
        bookingType: chosenBooking.bookingType || 'Direct',
        bookingNumber: chosenBooking.bookingNumber || '',
        boardBasis: chosenBooking.boardBasis || 'Room Only',
        remarks: chosenBooking.remarks || '',
        amount: parentAmt,
        currencyCode: chosenBooking.currency || reg.currency || reg.currencyCode || 'USD',
        paymentStatus: reg.paymentStatus || chosenBooking.paymentStatus || 'Pending',
        registrationStatus: reg.registrationStatus || 'Pending',
        checkInDate: formatLocalDate(chosenBooking.checkInDate || reg.checkInDate),
        checkOutDate: formatLocalDate(chosenBooking.checkOutDate || reg.checkOutDate),
        numberOfNights: chosenBooking.numberOfNights || reg.numberOfNights || reg.nights || 0
      });
      fetchAdvancePayments(chosenBooking.id);
    } else {
      setSelectedBookingId(null);
      // Default blank/pre-filled values fallback
      setSidebarAllocatedRooms([]);
      setBookingForm({
        roomType: defaultRoomType,
        room: '',
        bookingType: 'Direct',
        bookingNumber: `D-${1000 + reg.id}`,
        boardBasis: 'Room Only',
        remarks: '',
        amount: reg.totalAmount || '',
        currencyCode: reg.currency || reg.currencyCode || 'USD',
        paymentStatus: reg.paymentStatus || 'Pending',
        registrationStatus: reg.registrationStatus || 'Pending',
        checkInDate: formatLocalDate(reg.checkInDate),
        checkOutDate: formatLocalDate(reg.checkOutDate),
        numberOfNights: reg.numberOfNights || reg.nights || 0
      });
      setAdvancePayments([]);
    }

    const guestCurrency = getBookingCurrency(chosenBooking, reg);
    let guestExRate = 1;
    if (chosenBooking?.exchangeRate && parseFloat(chosenBooking.exchangeRate) > 0) {
      guestExRate = parseFloat(chosenBooking.exchangeRate);
    } else if (guestCurrency === 'USD') {
      guestExRate = 300;
    } else if (guestCurrency === 'EUR') {
      guestExRate = 325;
    } else if (guestCurrency === 'AUD') {
      guestExRate = 220;
    }

    setPaymentForm(prev => ({
      ...prev,
      currencyCode: guestCurrency,
      exchangeRate: guestExRate,
      amount: ''
    }));
    setBankSlipForm(prev => ({
      ...prev,
      bankKey: getBankKeyForCurrency(guestCurrency)
    }));
    setBookingSuccess(false);
    setIsEditingBooking(false);
  };

  const handleSwitchBooking = (b) => {
    if (!b) return;
    setSelectedBookingId(b.id);
    setIsEditingBooking(false);
    setBookingSuccess(false);

    const parentAmt = (b.totalAmount && b.totalAmount > 0)
      ? b.totalAmount
      : (selectedReg?.totalAmount && selectedReg?.totalAmount > 0 ? selectedReg.totalAmount : '');

    const initialAllocatedRooms = getRoomsForBooking(b);
    setSidebarAllocatedRooms(initialAllocatedRooms);

    setBookingForm({
      roomType: b.roomType || selectedReg?.roomType || defaultRoomType,
      room: b.roomNumber || selectedReg?.roomNumber || selectedReg?.room || '',
      bookingType: b.bookingType || 'Direct',
      bookingNumber: b.bookingNumber || '',
      boardBasis: b.boardBasis || 'Room Only',
      remarks: b.remarks || '',
      amount: parentAmt,
      currencyCode: b.currency || selectedReg?.currency || selectedReg?.currencyCode || 'USD',
      paymentStatus: selectedReg?.paymentStatus || b.paymentStatus || 'Pending',
      registrationStatus: selectedReg?.registrationStatus || 'Pending',
      checkInDate: formatLocalDate(b.checkInDate || selectedReg?.checkInDate),
      checkOutDate: formatLocalDate(b.checkOutDate || selectedReg?.checkOutDate),
      numberOfNights: b.numberOfNights || selectedReg?.numberOfNights || selectedReg?.nights || 0
    });

    const bCurr = getBookingCurrency(b, selectedReg);
    let bRate = 1;
    if (b.exchangeRate && parseFloat(b.exchangeRate) > 0) {
      bRate = parseFloat(b.exchangeRate);
    } else if (bCurr === 'USD') bRate = 300;
    else if (bCurr === 'EUR') bRate = 325;
    else if (bCurr === 'AUD') bRate = 220;

    setPaymentForm(prev => ({
      ...prev,
      currencyCode: bCurr,
      exchangeRate: bRate,
      amount: ''
    }));
    setBankSlipForm(prev => ({
      ...prev,
      bankKey: getBankKeyForCurrency(bCurr)
    }));

    fetchAdvancePayments(b.id);
  };

  // Upload or replace Passport/NIC photo
  const handlePassportPhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedReg) return;

    setUploadingPhoto(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Data = reader.result;
        const res = await fetch(`${API_BASE}/guest-registrations/${selectedReg.id}/booking-details`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            passportFrontPath: base64Data,
            guestPhotoPath: base64Data
          })
        });

        if (res.ok) {
          const updated = await res.json();
          setSelectedReg(updated);
          fetchRegistrations();
        } else {
          alert('Failed to upload photo');
        }
        setUploadingPhoto(false);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error('Error uploading photo:', err);
      setUploadingPhoto(false);
    }
  };



  // Switch Booking Number Prefix Dynamically
  const handleBookingChannelChange = (channel) => {
    let newBookingNumber = bookingForm.bookingNumber;
    if (newBookingNumber.startsWith('B-') && channel === 'Direct') {
      newBookingNumber = 'D-' + newBookingNumber.substring(2);
    } else if (newBookingNumber.startsWith('D-') && channel === 'Booking.com') {
      newBookingNumber = 'B-' + newBookingNumber.substring(2);
    } else if (!newBookingNumber) {
      newBookingNumber = (channel === 'Direct' ? 'D-' : 'B-') + (1000 + (selectedReg?.id || 0));
    }
    setBookingForm({
      ...bookingForm,
      bookingType: channel,
      bookingNumber: newBookingNumber
    });
  };

  const handleDateChange = (field, val) => {
    setBookingForm(prev => {
      const updated = { ...prev, [field]: val };
      if (updated.checkInDate && updated.checkOutDate) {
        const start = new Date(updated.checkInDate);
        const end = new Date(updated.checkOutDate);
        const diffTime = end - start;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        updated.numberOfNights = diffDays > 0 ? diffDays : 0;
      }
      return updated;
    });
  };

  // Submit Booking Form
  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    if (!selectedReg) return;
    setUpdatingBooking(true);
    setBookingSuccess(false);

    try {
      const associated = getBookingForReg(selectedReg.id);

      // 1. Determine Currency
      const finalCurrency = bookingForm.currencyCode || associated?.currency || 'USD';

      // 2. Determine Room Prices JSON with currency attached
      let finalRoomPrices = '';
      if (sidebarAllocatedRooms && sidebarAllocatedRooms.length > 0) {
        const roomsWithCurrency = sidebarAllocatedRooms.map(r => ({
          ...r,
          currency: finalCurrency
        }));
        finalRoomPrices = JSON.stringify(roomsWithCurrency);
      } else if (associated?.roomPrices) {
        finalRoomPrices = associated.roomPrices;
      }

      // 3. Determine Total Price / Amount
      let finalAmount = bookingForm.amount;
      if (!finalAmount || parseFloat(finalAmount) <= 0) {
        if (sidebarAllocatedRooms && sidebarAllocatedRooms.length > 0) {
          finalAmount = sidebarAllocatedRooms.reduce((sum, item) => sum + (parseFloat(item.price) || 0), 0);
        } else if (associated?.totalAmount || associated?.amount) {
          finalAmount = associated.totalAmount || associated.amount;
        }
      }

      // 4. Determine Room & RoomType
      let finalRoom = bookingForm.room;
      let finalRoomType = bookingForm.roomType;
      if (sidebarAllocatedRooms && sidebarAllocatedRooms.length > 0) {
        finalRoom = sidebarAllocatedRooms.map(r => r.roomNumber).join(', ');
        finalRoomType = sidebarAllocatedRooms.map(r => r.roomType).join(', ');
      }

      const payload = {
        ...bookingForm,
        bookingId: associated?.id,
        room: finalRoom,
        roomType: finalRoomType,
        amount: finalAmount,
        currency: finalCurrency,
        currencyCode: finalCurrency,
        tableCurrency: finalCurrency,
        roomPrices: finalRoomPrices,
        guestName: selectedReg ? selectedReg.guestName : ''
      };

      const response = await fetch(`${API_BASE}/guest-registrations/${selectedReg.id}/booking-details`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error('Failed to update booking details');
      
      const updatedReg = await response.json();
      setSelectedReg(updatedReg);
      setBookingSuccess(true);
      setIsEditingBooking(false);

      // Immediately sync paymentForm currency and bankSlip
      setPaymentForm(prev => ({
        ...prev,
        currencyCode: finalCurrency
      }));
      setBankSlipForm(prev => ({
        ...prev,
        bankKey: getBankKeyForCurrency(finalCurrency)
      }));
      
      // Refresh list and sync payments history
      const latestBookings = await fetchRegistrations();
      const updatedBooking = latestBookings.find(b => b.guestRegistrationId === selectedReg.id);
      if (updatedBooking) {
        fetchAdvancePayments(updatedBooking.id);
      }
    } catch (err) {
      alert(err.message || 'Error updating booking details');
    } finally {
      setUpdatingBooking(false);
    }
  };

  const handlePaymentCurrencyChange = (e) => {
    const curr = e.target.value;
    const booking = getBookingForReg(selectedReg?.id);
    const bCurr = getBookingCurrency(booking, selectedReg, bookingForm);
    const bookingExRate = parseFloat(booking?.exchangeRate) || (bCurr === 'EUR' ? 345 : bCurr === 'AUD' ? 220 : 320);

    let rate = 1;
    if (curr === bCurr && bookingExRate > 1) {
      rate = bookingExRate;
    } else if (curr === 'USD') {
      rate = (bCurr === 'USD' ? bookingExRate : 320);
    } else if (curr === 'EUR') {
      rate = (bCurr === 'EUR' ? bookingExRate : 345);
    } else if (curr === 'AUD') {
      rate = (bCurr === 'AUD' ? bookingExRate : 220);
    } else if (curr === 'LKR') {
      rate = bookingExRate || 320;
    }

    const currentCurr = paymentForm.currencyCode || bCurr;
    let newAmount = paymentForm.amount;

    if (newAmount && parseFloat(newAmount) > 0) {
      const numAmt = parseFloat(newAmount);
      if (currentCurr !== 'LKR' && curr === 'LKR') {
        newAmount = (numAmt * rate).toFixed(2);
      } else if (currentCurr === 'LKR' && curr !== 'LKR') {
        const activeRate = parseFloat(paymentForm.exchangeRate) || rate || 1;
        newAmount = (numAmt / activeRate).toFixed(2);
      }
    }

    setPaymentForm(prev => ({ 
      ...prev, 
      currencyCode: curr, 
      exchangeRate: rate,
      amount: newAmount
    }));
  };

  const handleSavePayment = async (e, tab, remainingBalanceInBookingCurrency) => {
    e.preventDefault();
    if (!selectedReg) return;
    const booking = getBookingForReg(selectedReg.id);
    if (!booking) { alert('Please save the booking details first.'); return; }
    if (!paymentForm.amount || parseFloat(paymentForm.amount) <= 0) {
      alert('Please enter a valid amount.'); return;
    }
    if (!paymentForm.exchangeRate || parseFloat(paymentForm.exchangeRate) <= 0) {
      alert('Please enter a valid exchange rate.'); return;
    }

    const bookingCurrency = getBookingCurrency(booking, selectedReg, bookingForm);

    const enteredAmount = parseFloat(paymentForm.amount);
    const enteredCurrency = paymentForm.currencyCode || bookingCurrency;
    const exRate = parseFloat(paymentForm.exchangeRate);
    const otherCharges = parseFloat(paymentForm.otherCharges) || 0;
    const netEnteredAmount = Math.max(0, enteredAmount - otherCharges);
    const convertedLkr = enteredCurrency === 'LKR' ? netEnteredAmount : netEnteredAmount * exRate;

    // Convert entered net amount to booking currency
    let amountInBookingCurrency = netEnteredAmount;
    if (enteredCurrency.toUpperCase() !== bookingCurrency.toUpperCase()) {
      if (enteredCurrency === 'LKR' && exRate > 0) {
        amountInBookingCurrency = netEnteredAmount / exRate;
      }
    }

    // Calculate total paid in booking currency
    let currentPaidInBookingCurrency = 0;
    getVisiblePayments(advancePayments).forEach(p => {
      if (p.baseEquivalentAmount != null && !isNaN(p.baseEquivalentAmount) && parseFloat(p.baseEquivalentAmount) > 0) {
        currentPaidInBookingCurrency += parseFloat(p.baseEquivalentAmount);
        return;
      }
      const pCurr = p.currencyCode || p.currency || bookingCurrency;
      let pAmt = p.amountInCurrency != null && !isNaN(p.amountInCurrency) ? parseFloat(p.amountInCurrency) : (p.amount != null && !isNaN(p.amount) ? parseFloat(p.amount) : 0);
      if (pCurr.toUpperCase() === bookingCurrency.toUpperCase()) {
        currentPaidInBookingCurrency += pAmt;
      } else if (pCurr.toUpperCase() === 'LKR' && bookingCurrency !== 'LKR') {
        const rate = parseFloat(p.exchangeRate || exRate || 1);
        if (rate > 0) currentPaidInBookingCurrency += (p.convertedAmountLkr || p.amountLkr || pAmt) / rate;
      } else {
        const bRate = parseFloat(exRate || p.exchangeRate || 1);
        const lkrVal = parseFloat(p.convertedAmountLkr || p.amountLkr || (pAmt * (parseFloat(p.exchangeRate) || 1)));
        currentPaidInBookingCurrency += (bRate > 0 && lkrVal > 0) ? (lkrVal / bRate) : pAmt;
      }
    });

    const relatedBookings = bookings.filter(b => {
      if (!selectedReg) return false;
      if (b.guestRegistrationId === selectedReg.id) return true;
      const baseBNum = booking.bookingNumber || selectedReg?.bookingNumber;
      if (baseBNum && b.bookingNumber && (b.bookingNumber.startsWith(baseBNum + '/') || b.bookingNumber === baseBNum)) {
        return true;
      }
      return false;
    });
    const baseBookingItem = relatedBookings.find(b => !b.bookingNumber || !b.bookingNumber.includes('/'));
    const discBookings = relatedBookings.filter(b => b.bookingNumber && b.bookingNumber.includes('/DISC'));
    const rawBaseAmount = baseBookingItem ? parseFloat(baseBookingItem.totalAmount || baseBookingItem.amount || 0) : parseFloat(booking.totalAmount || 0);
    const validBaseAmount = (!isNaN(rawBaseAmount) && rawBaseAmount > 0) ? rawBaseAmount : parseFloat(selectedReg?.totalAmount || 0);
    const totalDiscountDeduction = discBookings.reduce((sum, b) => sum + Math.abs(parseFloat(b.totalAmount || b.amount || 0)), 0);
    const netBookingAmount = Math.max(0, validBaseAmount - totalDiscountDeduction);

    const newTotalInBookingCurrency = currentPaidInBookingCurrency + amountInBookingCurrency;
    const isFull = netBookingAmount > 0 
      ? newTotalInBookingCurrency >= (netBookingAmount - 0.05)
      : (tab === 'FULL');

    let finalRemarks = paymentForm.remarks || '';
    if (paymentForm.paymentMethod === 'Card' && parseFloat(paymentForm.cardFee) > 0) {
      finalRemarks = `${finalRemarks ? finalRemarks + ' ' : ''}[Charges: ${parseFloat(paymentForm.cardFee)}]`;
    }
    if (parseFloat(paymentForm.otherCharges) > 0) {
      finalRemarks = `${finalRemarks ? finalRemarks + ' ' : ''}[Other Charges: ${parseFloat(paymentForm.otherCharges)}]`;
    }

    const payload = {
      bookingId: booking.id,
      guestRegistrationId: selectedReg.id,
      propertyId: booking?.propertyId || currentProperty?.id || 2,
      paymentType: isFull ? 'FINAL' : 'ADVANCE',
      amount: netEnteredAmount,
      currencyCode: enteredCurrency,
      currency: enteredCurrency,
      exchangeRate: exRate,
      convertedAmountLkr: convertedLkr,
      amountLkr: convertedLkr,
      amountInCurrency: netEnteredAmount,
      paymentMethod: paymentForm.paymentMethod,
      referenceNumber: paymentForm.referenceNumber || null,
      receiptNumber: (paymentForm.referenceNumber && /^\d{2}-\d{3,}$/.test(paymentForm.referenceNumber.trim())) ? paymentForm.referenceNumber.trim() : null,
      remarks: finalRemarks.trim(),
      createdBy: user.username,
      slipPath: paymentForm.slipPath || '',
      paymentSlipUrl: paymentForm.slipPath || '',
      isAdvancePayment: !isFull
    };

    setSavingPayment(true);
    try {
      if (isSplitPayment) {
        const validSplits = splitRows.filter(r => parseFloat(r.amountInCurrency) > 0);
        if (validSplits.length < 2) {
          toast.error('Please enter amounts for at least 2 payment methods in Split Payment mode.');
          setSavingPayment(false);
          return;
        }
        const splitPayload = {
          bookingId: booking.id,
          guestRegistrationId: selectedReg.id,
          propertyId: booking.propertyId || currentProperty?.id || 2,
          paymentType: isFull ? 'FINAL' : 'ADVANCE',
          currency: paymentForm.currencyCode || 'USD',
          exchangeRate: parseFloat(paymentForm.exchangeRate) || 1,
          paymentDate: paymentForm.paymentDate || new Date().toISOString().split('T')[0],
          otherCharges: parseFloat(paymentForm.otherCharges) || 0,
          remarks: paymentForm.remarks || '',
          createdBy: user.username,
          splits: validSplits.map(r => ({
            paymentMethod: r.paymentMethod,
            amountInCurrency: parseFloat(r.amountInCurrency),
            cardFee: r.paymentMethod === 'Card' ? (parseFloat(r.cardFee) || 0) : 0,
            referenceNumber: r.referenceNumber || ''
          }))
        };
        const res = await fetch(`${API_BASE}/payments/split`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(splitPayload)
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || 'Failed to save split payment');
        }
        toast.success('Split payment recorded successfully!');
        setIsSplitPayment(false);
        setSplitRows([
          { paymentMethod: 'Cash', amountInCurrency: '', cardFee: '', referenceNumber: '' },
          { paymentMethod: 'Card', amountInCurrency: '', cardFee: '', referenceNumber: '' }
        ]);
        setSavingPayment(false);
        return;
      }

      const res = await fetch(`${API_BASE}/payments/advance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error('Failed to save payment');
      const savedPayment = await res.json();

      // Determine new payment status
    let newPaymentStatus = 'Unpaid';
    if (isFull || newTotalInBookingCurrency >= (netBookingAmount - 0.01)) newPaymentStatus = 'Paid';
    else if (newTotalInBookingCurrency > 0) newPaymentStatus = 'Partially Paid';

    await fetch(`${API_BASE}/guest-registrations/${selectedReg.id}/booking-details`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentStatus: newPaymentStatus })
    });

    if (booking?.id) {
      await fetch(`${API_BASE}/bookings/${booking.id}/payment-status?paymentStatus=${newPaymentStatus}`, {
        method: 'PUT'
      });
    }

    setSelectedReg(prev => ({ ...prev, paymentStatus: newPaymentStatus }));
    fetchRegistrations();
    fetchAdvancePayments(booking.id);

    setSelectedPaymentForReceipt(savedPayment);
    const baseBooking = bookings.find(b => b.guestRegistrationId === selectedReg?.id && (!b.bookingNumber || !b.bookingNumber.includes('/')));
    const realBooking = baseBooking || getBookingForReg(selectedReg?.id) || booking;
    setReceiptData({
      ...savedPayment,
      guestName: selectedReg.guestName,
      bookingRef: realBooking?.bookingNumber || bookingForm.bookingNumber || (selectedReg.passportNumber || '').replace(/^SV-?/i, ''),
      roomNumber: realBooking?.roomNumber || bookingForm.room,
      totalAmount: validBaseAmount,
      bookingCurrency: bookingCurrency
    });
    setShowReceiptModal(true);

      setPaymentForm({
        amount: '',
        currencyCode: bookingCurrency,
        exchangeRate: exRate,
        paymentMethod: 'Cash',
        cardFee: '',
        otherCharges: '',
        referenceNumber: '',
        remarks: '',
        paymentDate: new Date().toISOString().split('T')[0],
        slipPath: ''
      });
    } catch (err) {
      alert(err.message || 'Error saving payment');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleGenerateReceipt = async (paymentId, fallbackPaymentList = null) => {
    try {
      const list = fallbackPaymentList || advancePayments;
      const p = list.find(pay => pay.id === paymentId) || { id: paymentId };
      setSelectedPaymentForReceipt(p);

      try {
        const res = await fetch(`${API_BASE}/receipts/advance/${paymentId}`);
        if (res.ok) {
          const data = await res.json();
          setReceiptData(data);
        } else {
          // Fallback receipt object if backend returned non-200
          setReceiptData({
            id: paymentId,
            receiptNumber: p.receiptNumber || (p.referenceNumber && !p.referenceNumber.startsWith('D-') ? p.referenceNumber : `${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(paymentId).slice(-3).padStart(3, '0')}`),
            paymentId: paymentId,
            generatedAt: p.createdAt || p.paymentDate || new Date().toISOString(),
            generatedBy: p.createdBy || 'Front Office'
          });
        }
      } catch (fetchErr) {
        // Fallback receipt object if network fetch failed
        console.warn('Backend receipt fetch failed, using local receipt fallback:', fetchErr);
        setReceiptData({
          id: paymentId,
          receiptNumber: p.receiptNumber || (p.referenceNumber && !p.referenceNumber.startsWith('D-') ? p.referenceNumber : `${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(paymentId).slice(-3).padStart(3, '0')}`),
          paymentId: paymentId,
          generatedAt: p.createdAt || p.paymentDate || new Date().toISOString(),
          generatedBy: p.createdBy || 'Front Office'
        });
      }

      setShowReceiptModal(true);
    } catch (err) {
      console.error('Error in handleGenerateReceipt:', err);
      setShowReceiptModal(true);
    }
  };



  const qrPort = window.location.port ? `:${window.location.port}` : '';
  const qrUrl = `${window.location.protocol}//${customHost}${qrPort}/qr-register`;
  const qrImageSrc = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(qrUrl)}`;

  const handleDownloadQr = async () => {
    try {
      const response = await fetch(qrImageSrc);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'serene_villa_checkin_qr.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download QR code', error);
      alert('Could not download QR code. Please try again or right-click the image to save.');
    }
  };

  const handleShareQr = () => {
    const shareText = `Scan this QR code or click the link to fill out the Serene Villa Guest Registration Form: ${qrUrl}`;
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`;
    window.open(whatsappUrl, '_blank');
  };

  const relatedBookings = React.useMemo(() => {
    if (!selectedReg) return [];
    return getAllBookingsForReg(selectedReg);
  }, [selectedReg, bookings, registrations]);

  const associatedBooking = React.useMemo(() => {
    if (!selectedReg) return null;
    if (selectedBookingId) {
      const found = (bookings || []).find(b => b.id === selectedBookingId);
      if (found) return found;
    }
    return relatedBookings[0] || getBookingForReg(selectedReg.id);
  }, [selectedReg, selectedBookingId, relatedBookings, bookings]);

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
      {/* Header Area */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Guest Registrations</h2>
          <p className="text-sm text-slate-500 font-medium mt-0.5">Manage public QR submissions and allocate booking details</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button 
            onClick={() => setShowQr(true)} 
            className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold py-2.5 px-4 rounded-xl text-xs transition flex items-center gap-1.5 shadow-sm"
          >
            <QrCode className="h-4 w-4 text-emerald-600" /> Guest Registration QR Code
          </button>
          <button 
            onClick={() => navigate('/qr-register')} 
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition flex items-center gap-1.5 shadow-sm shadow-emerald-500/10"
          >
            <Plus className="h-4 w-4" /> Guest QR Form Link
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col md:flex-row gap-3 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
        {/* Search Bar */}
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 text-slate-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Search by name, passport, WhatsApp, nationality..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-emerald-500 transition placeholder-slate-400 text-slate-750"
          />
        </div>

        {/* Status Filter */}
        <div className="min-w-[160px]">
          <select
            value={statusFilter}
            onChange={(e) => handleStatusFilterChange(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-700 font-semibold focus:outline-none focus:border-emerald-500 transition cursor-pointer"
          >
            <option value="">All Payment Statuses</option>
            <option value="Paid">Paid</option>
            <option value="Paid Advance">Paid Advance</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Pending">Pending</option>
          </select>
        </div>
      </div>

      {/* Main Content Grid: Table + Sidebar Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Guest Table Area */}
        <div className="lg:col-span-7 min-w-0 w-full space-y-4">
          {loading && (
            <div className="flex items-center justify-center p-12 bg-white rounded-2xl border border-slate-100 shadow-sm">
              <Loader className="h-6 w-6 text-emerald-700 animate-spin mr-2" />
              <span className="font-bold text-slate-500 text-sm">Loading registrations...</span>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              <span>{error}</span>
            </div>
          )}

          {!loading && !error && (
            <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden">
              {/* Top Scrollbar for Mobile UX */}
              {isScrollable && (
                <div 
                  ref={topScrollRef} 
                  onScroll={handleTopScroll} 
                  className="overflow-x-auto overflow-y-hidden border-b border-slate-100 bg-slate-50/40"
                  style={{ height: '10px' }}
                >
                  <div style={{ width: `${tableWidth}px`, height: '1px' }}></div>
                </div>
              )}

              <div 
                ref={tableContainerRef}
                onScroll={handleTableScroll}
                className="overflow-x-auto"
              >
                <table ref={tableRef} className="w-full text-left border-collapse text-xs whitespace-nowrap">
                  <thead>                    <tr className="bg-slate-50/50 border-b border-slate-100 text-slate-450 font-bold uppercase tracking-wider">
                      <th className="p-4">Guest</th>
                      <th className="p-4">Passport / WhatsApp</th>
                      <th className="p-4">Dates & Room</th>
                      <th className="p-4">Status</th>
                      <th className="p-4 text-right">Actions</th>
                      <th className="p-4 text-center w-12">Delete</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-slate-600 font-semibold">
                    {(() => {
                      const displayRegistrations = [];
                      const seenIds = new Set();
                      (registrations || []).forEach(reg => {
                        if (reg && reg.id != null && !seenIds.has(reg.id)) {
                          seenIds.add(reg.id);
                          displayRegistrations.push(reg);
                        } else if (reg && reg.id == null) {
                          displayRegistrations.push(reg);
                        }
                      });
                      return displayRegistrations;
                    })().map((reg) => {
                      const booking = getBookingForReg(reg.id);
                      const isSelected = selectedReg && selectedReg.id === reg.id;
                      
                      return (
                        <tr 
                          key={reg.id} 
                          onClick={() => handleSelectGuest(reg, booking?.id)}
                          className={`hover:bg-slate-50/20 cursor-pointer transition ${
                            isSelected ? 'bg-emerald-50/30 hover:bg-emerald-50/40' : ''
                          }`}
                        >
                          <td className="p-4 flex items-center gap-3">
                            <div className="h-9 w-9 rounded-full overflow-hidden bg-emerald-50 border border-emerald-100/60 shrink-0 flex items-center justify-center font-bold text-emerald-800 text-sm">
                              {reg.passportFrontPath || reg.guestPhotoPath ? (
                                <img 
                                  src={getPhotoUrl(reg.passportFrontPath || reg.guestPhotoPath)} 
                                  alt={reg.guestName}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    // Hide image and fallback to initials
                                    e.target.style.display = 'none';
                                  }}
                                />
                              ) : (
                                reg.guestName ? reg.guestName.charAt(0).toUpperCase() : 'G'
                              )}
                            </div>
                            <div>
                              <p className="font-extrabold text-slate-900 text-sm">{reg.guestName}</p>
                              <p className="text-[10px] text-slate-400 mt-0.5">{reg.country || reg.nationality || 'Other'}</p>
                            </div>
                          </td>
                          <td className="p-4">
                            <p className="font-mono text-slate-800 font-bold">{(reg.passportNumber || '').replace(/^SV-?/i, '')}</p>
                            <p className="text-slate-400 font-semibold text-[11px] mt-0.5">{reg.whatsappNumber || reg.whatsAppNumber || 'N/A'}</p>
                          </td>
                          <td className="p-4">
                            <div className="text-slate-850"><span className="font-extrabold text-slate-400 text-[10px] mr-1">IN:</span> {reg.checkInDate}</div>
                            <div className="text-slate-850 mt-0.5"><span className="font-extrabold text-slate-400 text-[10px] mr-1">OUT:</span> {reg.checkOutDate}</div>
                            <p className="text-slate-500 font-bold text-[11px] mt-1">
                              {booking ? (booking.roomNumber ? `Room ${booking.roomNumber}` : 'Unallocated') : (reg.roomNumber ? `Room ${reg.roomNumber}` : 'Unallocated')}
                            </p>
                          </td>
                          <td className="p-4 space-y-1">
                            <div className="flex flex-wrap items-center gap-1">
                              {(() => {
                                const b = booking;
                                const tot = parseFloat(b?.totalAmount || reg.totalAmount || 0);
                                const rawStatus = (b?.paymentStatus || reg.paymentStatus || 'Pending').trim();
                                const status = rawStatus.toLowerCase();
                                
                                // Check all payments for this booking/registration to determine true payment status
                                const bNum = (b?.bookingNumber || reg.bookingNumber || '').split('/')[0].trim().toLowerCase();
                                const relatedPayments = (allPayments || []).filter(p => {
                                  if (b && p.bookingId === b.id) return true;
                                  if (p.guestRegistrationId === reg.id) return true;
                                  const pRef = (p.referenceNumber || p.bookingRef || '').split('/')[0].trim().toLowerCase();
                                  return bNum && pRef && pRef === bNum;
                                });

                                let totalPaid = 0;
                                const bCurr = (b?.currency || reg.currency || 'USD').toUpperCase();
                                const exRate = parseFloat(b?.exchangeRate || 1) || 1;

                                relatedPayments.forEach(p => {
                                  const pCurr = (p.currencyCode || p.currency || bCurr).toUpperCase();
                                  const pAmt = parseFloat(p.amount || p.amountInCurrency || 0);
                                  const pLkr = parseFloat(p.convertedAmountLkr || p.amountLkr || 0);
                                  const pExRate = parseFloat(p.exchangeRate || exRate || 1) || 1;
                                  if (pCurr === bCurr) totalPaid += pAmt;
                                  else if (bCurr === 'LKR') totalPaid += (pLkr > 0 ? pLkr : pAmt * pExRate);
                                  else totalPaid += (pLkr > 0 ? pLkr : pAmt) / pExRate;
                                });

                                let displayStatus = 'Pending';
                                let colorClass = 'bg-blue-100 text-blue-700';

                                if ((tot > 0 && totalPaid >= (tot - 0.05)) || (b?.paymentStatus && b.paymentStatus.toLowerCase() === 'paid')) {
                                  displayStatus = 'Paid';
                                  colorClass = 'bg-emerald-100 text-emerald-800 font-black';
                                } else if (totalPaid > 0) {
                                  displayStatus = 'Advance';
                                  colorClass = 'bg-amber-100 text-amber-800 font-bold';
                                } else if (status === 'paid' || status === 'fully paid') {
                                  displayStatus = 'Paid';
                                  colorClass = 'bg-emerald-100 text-emerald-800 font-black';
                                } else if (status.includes('paid advance') || status.includes('partially') || status === 'advance') {
                                  displayStatus = 'Advance';
                                  colorClass = 'bg-amber-100 text-amber-800 font-bold';
                                } else if (status === 'unpaid' || status === 'non paid' || status === 'nonpaid' || status.includes('non')) {
                                  displayStatus = 'Non Paid';
                                  colorClass = 'bg-rose-100 text-rose-700 font-bold';
                                }

                                return (
                                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] ${colorClass}`}>
                                    {displayStatus}
                                  </span>
                                );
                              })()}

                              {/* Pending Add-on Badges (Extra Night / Extra Person) */}
                              {(() => {
                                const extras = getExtraBookingsForReg(reg);
                                const unpaid1N = extras.filter(b => b.bookingNumber?.includes('/1N') && (b.paymentStatus || '').toLowerCase() !== 'paid');
                                const unpaid1P = extras.filter(b => b.bookingNumber?.includes('/1P') && (b.paymentStatus || '').toLowerCase() !== 'paid');

                                return (
                                  <>
                                    {unpaid1N.length > 0 && (
                                      <span
                                        title={`Extra Night Pending Payment (${unpaid1N.map(b => b.bookingNumber).join(', ')})`}
                                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-300/80 text-[8.5px] font-black uppercase shadow-2xs animate-pulse"
                                      >
                                        <span>🌙</span> 1N Due
                                      </span>
                                    )}
                                    {unpaid1P.length > 0 && (
                                      <span
                                        title={`Extra Person Pending Payment (${unpaid1P.map(b => b.bookingNumber).join(', ')})`}
                                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-800 border border-purple-300/80 text-[8.5px] font-black uppercase shadow-2xs animate-pulse"
                                      >
                                        <span>👤</span> 1P Due
                                      </span>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                            <div>
                              <span className={`inline-block px-2 py-0.5 bg-slate-50 rounded text-[9px] text-slate-500 font-bold border border-slate-100/50`}>
                                {reg.registrationStatus}
                              </span>
                            </div>
                          </td>
                          <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1.5">
                              {isAdmin && (
                                <button
                                  onClick={(e) => handleToggleVisibility(reg, e)}
                                  title={reg.isHiddenFromFrontOffice ? "Show to Front Office" : "Hide from Front Office"}
                                  className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition shadow-sm"
                                >
                                  {reg.isHiddenFromFrontOffice ? (
                                    <Eye className="h-3.5 w-3.5 text-rose-600" />
                                  ) : (
                                    <EyeOff className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              )}

                              <button
                                onClick={() => handleSelectGuest(reg, booking?.id)}
                                className="inline-flex items-center py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-755 text-white text-[11px] font-bold transition shadow-sm cursor-pointer"
                              >
                                Manage
                              </button>
                            </div>
                          </td>
                          <td className="p-4 text-center" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={() => handleDeleteRegistration(reg.id)}
                              title="Delete Registration"
                              className="p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 transition shadow-sm cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                    {registrations.length === 0 && (
                      <tr>
                        <td colSpan="6" className="p-8 text-center text-slate-400 font-bold">
                          No guest registrations match your search filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="flex items-center justify-between p-4 border-t border-slate-100 text-xs text-slate-500 bg-slate-50/50">
                <div>
                  Showing {page * pageSize + 1} to {Math.min((page + 1) * pageSize, totalElements)} of {totalElements} guests
                </div>
                
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setPage(p => Math.max(0, p - 1))}
                    disabled={page === 0}
                    className="p-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white transition"
                  >
                    <ChevronLeft size={14} />
                  </button>
                  
                  {Array.from({ length: totalPages }).map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setPage(idx)}
                      className={`px-3 py-1.5 rounded-lg border font-bold transition-all ${
                        page === idx 
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' 
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}

                  <button
                    onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                    disabled={page === totalPages - 1 || totalPages === 0}
                    className="p-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white transition"
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar Details and Booking Form Panel */}
        <div className="lg:col-span-5 min-w-0 w-full bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-6">
          {selectedReg ? (
            <div className="space-y-6">
              
              {/* Header Info (Centered Avatar & Title) */}
              <div className="relative border-b border-slate-100 pb-4 text-center flex flex-col items-center justify-center">
                <button 
                  onClick={() => {
                    setSelectedReg(null);
                    setSelectedSlipPreview(null);
                    setBankSlipForm({
                      bankKey: 'USD_PEOPLES_288402130016448',
                      paymentType: 'Advance Payment',
                      paidDate: new Date().toISOString().split('T')[0],
                      slipUrl: '',
                      fileName: ''
                    });
                  }}
                  className="absolute top-0 right-0 text-slate-400 hover:text-slate-600 p-1 bg-slate-50 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>

                <div className="h-16 w-16 rounded-full overflow-hidden bg-emerald-100 flex items-center justify-center text-emerald-800 text-xl font-black uppercase shadow-sm mx-auto mb-2.5 ring-4 ring-emerald-50">
                  {selectedReg.passportFrontPath || selectedReg.guestPhotoPath ? (
                    <img 
                      src={getPhotoUrl(selectedReg.passportFrontPath || selectedReg.guestPhotoPath)} 
                      alt={selectedReg.guestName}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.style.display = 'none';
                      }}
                    />
                  ) : (
                    selectedReg.guestName ? selectedReg.guestName.charAt(0).toUpperCase() : 'G'
                  )}
                </div>

                <h3 className="font-extrabold text-slate-900 text-base leading-tight">
                  Mr / Mrs {selectedReg.guestName}
                </h3>
                <p className="text-xs font-semibold text-slate-400 flex items-center justify-center gap-1 mt-1">
                  <Globe className="h-3.5 w-3.5 text-slate-400" /> {selectedReg.country || selectedReg.nationality || 'Not Specified'}
                </p>
              </div>

              {/* Multi-Reservation Selector */}
              {relatedBookings.length > 1 && (
                <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold text-emerald-900 uppercase tracking-wider flex items-center gap-1">
                      <Calendar className="h-3 w-3 text-emerald-600" />
                      Guest Reservations ({relatedBookings.length})
                    </span>
                    <span className="text-[9px] font-medium text-emerald-700">Click to switch</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {relatedBookings.map((b) => {
                      const isCurrent = associatedBooking && associatedBooking.id === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleSwitchBooking(b)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition flex items-center justify-between border ${
                            isCurrent 
                              ? 'bg-emerald-600 text-white font-bold border-emerald-600 shadow-sm'
                              : 'bg-white text-slate-700 hover:bg-emerald-50 border-emerald-100 hover:border-emerald-300 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className={`font-mono font-bold text-xs ${isCurrent ? 'text-white' : 'text-slate-900'}`}>
                              {b.bookingNumber}
                            </span>
                            <span className={`text-[10px] ${isCurrent ? 'text-emerald-100' : 'text-slate-500'}`}>
                              {b.bookingType || 'Direct'}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className={`text-[11px] font-mono font-bold ${isCurrent ? 'text-white' : 'text-slate-800'}`}>
                              {b.checkInDate || 'N/A'} → {b.checkOutDate || 'N/A'}
                            </span>
                            <span className={`block text-[9px] ${isCurrent ? 'text-emerald-100' : 'text-slate-400'}`}>
                              {b.roomNumber ? `Room ${b.roomNumber}` : 'Unallocated'} • {b.currency || 'USD'} {Number(b.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Guest Core Details */}
              <div className="space-y-3 text-xs bg-slate-50/50 border border-slate-100/50 p-4 rounded-xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Guest Information</h4>
                  <button 
                    type="button"
                    onClick={() => {
                      setIsEditingBooking(!isEditingBooking);
                      setBookingSuccess(false);
                    }}
                    className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 px-2.5 py-1 rounded-lg transition cursor-pointer shadow-2xs"
                  >
                    <Pencil size={11} /> {isEditingBooking ? 'Cancel Edit' : 'Edit Details'}
                  </button>
                </div>

                {bookingSuccess && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs font-semibold rounded-xl flex items-center gap-1.5">
                    <Check className="h-4 w-4" /> Booking details updated successfully!
                  </div>
                )}

                {!isEditingBooking ? (
                  /* READ-ONLY SUMMARY CARD */
                  <div className="grid grid-cols-2 gap-3">
                    {/* Reservation ID */}
                    <div className="space-y-1">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Booking Number</p>
                      <p className="font-mono font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                        <FileText className="h-3.5 w-3.5 text-slate-400" /> {associatedBooking?.bookingNumber || bookingForm.bookingNumber || (selectedReg.passportNumber || '').replace(/^SV-?/i, '') || `D-${1000 + selectedReg.id}`}
                      </p>
                    </div>

                    {/* WhatsApp Number */}
                    <div className="space-y-1">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">WhatsApp Number</p>
                      <p className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                        <Phone className="h-3.5 w-3.5 text-slate-400" /> {selectedReg.whatsappNumber || selectedReg.whatsAppNumber || 'N/A'}
                      </p>
                    </div>

                    {/* Check-In */}
                    <div className="space-y-1">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Check-In</p>
                      <p className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" /> {associatedBooking?.checkInDate || selectedReg.checkInDate || bookingForm.checkInDate || 'N/A'}
                      </p>
                    </div>

                    {/* Check-Out */}
                    <div className="space-y-1">
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Check-Out</p>
                      <p className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" /> {associatedBooking?.checkOutDate || selectedReg.checkOutDate || bookingForm.checkOutDate || 'N/A'}
                      </p>
                    </div>

                    {/* Total Nights */}
                    <div className="space-y-1 border-t border-slate-100/80 pt-2 mt-1 col-span-2 flex justify-between items-center">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Total Nights:</span>
                      <span className="font-extrabold text-emerald-700 text-xs">
                        {bookingForm.numberOfNights || selectedReg.numberOfNights || selectedReg.nights || 1} Nights
                      </span>
                    </div>

                    {/* Pax */}
                    <div className="space-y-1 col-span-2 flex justify-between items-center">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Pax:</span>
                      <span className="font-extrabold text-slate-800">{selectedReg.adults || 1} Adults / {selectedReg.children || 0} Children</span>
                    </div>

                    {/* Booking Channel */}
                    <div className="space-y-1 col-span-2 flex justify-between items-center">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Booking Channel:</span>
                      <span className="font-extrabold text-slate-800">
                        {associatedBooking?.bookingType || bookingForm.bookingType || 'Direct Booking'}
                      </span>
                    </div>

                    {/* Room Details Table (Room Number & Price ONLY) */}
                    <div className="col-span-2 space-y-1.5 border-t border-slate-100/60 pt-2.5 mt-1">
                      {(() => {
                        const currency = getBookingCurrency(associatedBooking, selectedReg, bookingForm);
                        const totalAmt = parseFloat(associatedBooking?.totalAmount || bookingForm.amount || selectedReg?.totalAmount || 0);
                        let parsedItems = [];

                        // 1. Try parsing roomPrices JSON if present
                        if (associatedBooking?.roomPrices) {
                          try {
                            const p = JSON.parse(associatedBooking.roomPrices);
                            if (Array.isArray(p) && p.length > 0) {
                              parsedItems = p.map((item, idx) => ({
                                roomNumber: item.roomNumber || item.roomNum || `Room ${idx + 1}`,
                                price: item.price != null && item.price !== '' ? parseFloat(item.price) : null
                              }));
                            }
                          } catch(e) {}
                        }

                        // 2. Parse from roomNumber / roomType strings if roomPrices was empty
                        if (parsedItems.length === 0) {
                          const rawRoomNums = (associatedBooking?.roomNumber || bookingForm.room || selectedReg?.roomNumber || selectedReg?.room || '')
                            .split(',')
                            .map(r => r.trim())
                            .filter(Boolean);

                          const rawRoomTypes = (associatedBooking?.roomType || bookingForm.roomType || selectedReg?.roomType || '')
                            .split(',')
                            .map(t => t.trim())
                            .filter(Boolean);

                          const count = Math.max(rawRoomNums.length, rawRoomTypes.length, 1);

                          for (let i = 0; i < count; i++) {
                            let num = rawRoomNums[i] || (count > 1 ? `Room ${i + 1}` : (rawRoomNums[0] || 'Unallocated'));
                            if (num !== 'Unallocated' && !num.startsWith('Room')) {
                              num = `Room ${num}`;
                            }
                            parsedItems.push({
                              roomNumber: num,
                              price: totalAmt > 0 ? (totalAmt / count) : null
                            });
                          }
                        }

                        return (
                          <div className="space-y-2">
                            <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xs">
                              <table className="w-full text-left text-xs border-collapse">
                                <thead>
                                  <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-500 font-bold uppercase text-[9px] tracking-wider">
                                    <th className="py-2 px-3 font-extrabold">Room Number</th>
                                    <th className="py-2 px-3 font-extrabold text-right">Price ({currency})</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-medium text-slate-700 text-[11px]">
                                  {parsedItems.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-slate-50/50 transition">
                                      <td className="py-2.5 px-3 font-mono font-black text-slate-900">
                                        <span className="inline-block bg-emerald-50 text-emerald-800 border border-emerald-200/60 px-2.5 py-0.5 rounded text-[11px] font-extrabold">
                                          {item.roomNumber}
                                        </span>
                                      </td>
                                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 text-xs">
                                        {item.price != null && !isNaN(item.price) ? (
                                          `${currency} ${item.price.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                                        ) : (
                                          <span className="text-slate-400 font-normal italic">-</span>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Board Basis */}
                    <div className="space-y-1 col-span-2 flex justify-between items-center border-t border-slate-100/60 pt-1.5">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Board Basis:</span>
                      <span className="font-extrabold text-slate-800">
                        {associatedBooking?.boardBasis || bookingForm.boardBasis || 'Room Only'}
                      </span>
                    </div>

                    {/* Total Price */}
                    <div className="space-y-1 col-span-2 flex justify-between items-center border-t border-slate-100/80 pt-2">
                      <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Total Price:</span>
                      <span className="font-extrabold text-emerald-700 font-mono text-xs">
                        {getBookingCurrency(associatedBooking, selectedReg, bookingForm)} {parseFloat(associatedBooking?.totalAmount || bookingForm.amount || selectedReg?.totalAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </span>
                    </div>

                  </div>
                ) : (
                  /* EDIT MODE INLINE FORM */
                  <form onSubmit={handleBookingSubmit} className="space-y-3 pt-1">
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      {/* Multi-Room Selector */}
                      <div className="space-y-1 col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Rooms Allocated</label>
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setIsSidebarRoomDropdownOpen(!isSidebarRoomDropdownOpen)}
                            className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 font-bold text-slate-800 text-xs text-left flex justify-between items-center cursor-pointer shadow-2xs hover:border-emerald-500 transition"
                          >
                            <span className="truncate">
                              {sidebarAllocatedRooms && sidebarAllocatedRooms.length > 0
                                ? sidebarAllocatedRooms.map(r => r.roomNumber.startsWith('Room') ? r.roomNumber : `Room ${r.roomNumber}`).join(', ')
                                : 'Select Rooms to Allocate...'}
                            </span>
                            <span className="text-[9px] text-slate-400 font-bold ml-1">▼</span>
                          </button>

                          {isSidebarRoomDropdownOpen && (
                            <>
                              <div className="fixed inset-0 z-10" onClick={() => setIsSidebarRoomDropdownOpen(false)}></div>
                              <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-20 max-h-56 overflow-y-auto p-1.5 space-y-0.5 select-none animate-in fade-in zoom-in-95 duration-100">
                                {rooms.map((room) => {
                                  const cleanTarget = String(room.roomNumber).replace(/^(Room|Room\s*#?)\s*/i, '').trim();
                                  const currentAllocated = sidebarAllocatedRooms || [];
                                  const isChecked = currentAllocated.some(r => String(r.roomNumber).replace(/^(Room|Room\s*#?)\s*/i, '').trim() === cleanTarget);

                                  return (
                                    <label 
                                      key={room.id || room.roomNumber} 
                                      className="flex items-center gap-2 px-2.5 py-1.5 hover:bg-emerald-50/60 rounded-lg cursor-pointer text-xs text-slate-700 font-medium transition"
                                    >
                                      <input 
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => {
                                          let newAllocated;
                                          if (isChecked) {
                                            newAllocated = currentAllocated.filter(r => String(r.roomNumber).replace(/^(Room|Room\s*#?)\s*/i, '').trim() !== cleanTarget);
                                          } else {
                                            const defaultPrice = parseFloat(room.price || 0) > 0 ? parseFloat(room.price).toFixed(2) : '0.00';
                                            newAllocated = [
                                              ...currentAllocated,
                                              {
                                                roomType: room.roomType || 'Standard Room',
                                                roomNumber: cleanTarget,
                                                price: defaultPrice
                                              }
                                            ];
                                          }

                                          const roomString = newAllocated.map(r => r.roomNumber).join(', ');
                                          const roomTypeString = newAllocated.map(r => r.roomType).join(', ');
                                          const totalSum = newAllocated.reduce((sum, item) => sum + (parseFloat(item.price) || 0), 0);

                                          setSidebarAllocatedRooms(newAllocated);
                                          setBookingForm(prev => ({
                                            ...prev,
                                            room: roomString,
                                            roomType: roomTypeString || prev.roomType,
                                            amount: totalSum > 0 ? totalSum.toFixed(2) : prev.amount
                                          }));
                                        }}
                                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5 accent-emerald-600 cursor-pointer"
                                      />
                                      <span className="font-mono font-bold text-slate-900">{cleanTarget}</span>
                                      <span className="text-slate-500 font-normal">- {room.roomType}</span>
                                      {room.status && (
                                        <span className="text-[10px] text-slate-400 font-medium ml-auto">({room.status})</span>
                                      )}
                                    </label>
                                  );
                                })}
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Booking Channel */}
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Booking Channel</label>
                        <select
                          value={bookingForm.bookingType}
                          onChange={(e) => handleBookingChannelChange(e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 font-semibold text-slate-800 text-xs"
                        >
                          <option value="Direct">Direct</option>
                          <option value="Booking.com">Booking.com</option>
                          <option value="Agoda">Agoda</option>
                          <option value="Web">Web</option>
                        </select>
                      </div>

                      {/* Booking Number */}
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Booking Number</label>
                        <input
                          type="text"
                          placeholder="e.g. D-1002"
                          value={bookingForm.bookingNumber}
                          onChange={(e) => setBookingForm({...bookingForm, bookingNumber: e.target.value})}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 font-semibold text-slate-800 font-mono text-xs"
                        />
                      </div>

                      {/* Board Basis */}
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Board Basis</label>
                        <select
                          value={bookingForm.boardBasis}
                          onChange={(e) => setBookingForm({...bookingForm, boardBasis: e.target.value})}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 font-semibold text-slate-800 text-xs"
                        >
                          <option value="Room Only">Room Only</option>
                          <option value="Bed & Breakfast">Bed & Breakfast</option>
                          <option value="Half Board">Half Board</option>
                          <option value="Full Board">Full Board</option>
                        </select>
                      </div>

                      {/* Total Amount */}
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Total Amount ({bookingForm.currencyCode || associatedBooking?.currency || 'USD'})</label>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="e.g. 2250"
                          value={bookingForm.amount}
                          onChange={(e) => setBookingForm({ ...bookingForm, amount: e.target.value })}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 font-semibold text-slate-800 font-mono text-xs"
                        />
                      </div>

                      {/* Check-In Date */}
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Check-In Date</label>
                        <input
                          type="date"
                          value={bookingForm.checkInDate || ''}
                          onChange={(e) => handleDateChange('checkInDate', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 font-semibold text-slate-800 text-xs"
                        />
                      </div>

                      {/* Check-Out Date */}
                      <div className="space-y-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">Check-Out Date</label>
                        <input
                          type="date"
                          value={bookingForm.checkOutDate || ''}
                          onChange={(e) => handleDateChange('checkOutDate', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 font-semibold text-slate-800 text-xs"
                        />
                      </div>

                      {/* Editable Room Price Table in Edit Mode with Currency selector right above table */}
                      <div className="col-span-2 space-y-1.5 border-t border-slate-100/60 pt-2.5 mt-1">
                        <div className="flex justify-between items-center pb-0.5">
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Allocated Room Details & Pricing:</span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Currency:</span>
                            <select
                              value={bookingForm.currencyCode || associatedBooking?.currency || 'USD'}
                              onChange={(e) => setBookingForm({ ...bookingForm, currencyCode: e.target.value })}
                              className="bg-white border border-slate-200 rounded-md px-2 py-0.5 text-[11px] font-bold text-slate-700 cursor-pointer focus:outline-none focus:border-emerald-500 shadow-2xs"
                            >
                              <option value="USD">USD</option>
                              <option value="LKR">LKR</option>
                              <option value="EUR">EUR</option>
                              <option value="AUD">AUD</option>
                              <option value="GBP">GBP</option>
                            </select>
                          </div>
                        </div>

                        {sidebarAllocatedRooms && sidebarAllocatedRooms.length > 0 ? (
                          <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-2xs">
                            <table className="w-full text-left text-xs border-collapse">
                              <thead>
                                <tr className="bg-slate-50 border-b border-slate-200/80 text-slate-500 font-bold uppercase text-[9px] tracking-wider">
                                  <th className="py-2 px-3 font-extrabold">Room</th>
                                  <th className="py-2 px-3 font-extrabold">Type</th>
                                  <th className="py-2 px-3 font-extrabold text-right">Price ({bookingForm.currencyCode || associatedBooking?.currency || 'USD'})</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 font-medium text-slate-700 text-[11px]">
                                {sidebarAllocatedRooms.map((item, idx) => (
                                  <tr key={idx} className="hover:bg-slate-50/50 transition">
                                    <td className="py-2 px-3 font-mono font-black text-slate-900">
                                      <span className="inline-block bg-emerald-50 text-emerald-800 border border-emerald-200/60 px-2 py-0.5 rounded text-[11px] font-extrabold">
                                        {item.roomNumber.startsWith('Room') ? item.roomNumber : `Room ${item.roomNumber}`}
                                      </span>
                                    </td>
                                    <td className="py-2 px-3 font-medium text-slate-600 text-xs truncate max-w-[100px]">
                                      {item.roomType || 'Standard'}
                                    </td>
                                    <td className="py-1.5 px-3 text-right">
                                      <div className="inline-flex items-center gap-1 justify-end">
                                        <input
                                          type="number"
                                          step="0.01"
                                          value={item.price != null ? item.price : ''}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            const updatedAllocated = [...sidebarAllocatedRooms];
                                            updatedAllocated[idx] = {
                                              ...updatedAllocated[idx],
                                              price: val
                                            };
                                            const totalSum = updatedAllocated.reduce((sum, itm) => sum + (parseFloat(itm.price) || 0), 0);
                                            setSidebarAllocatedRooms(updatedAllocated);
                                            setBookingForm(prev => ({
                                              ...prev,
                                              amount: totalSum > 0 ? totalSum.toFixed(2) : prev.amount
                                            }));
                                          }}
                                          className="w-20 bg-white border border-slate-200 rounded-md px-1.5 py-1 text-right text-slate-800 focus:outline-none focus:border-emerald-500 font-bold font-mono text-xs"
                                        />
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div className="p-3 bg-amber-50/60 border border-amber-200/60 rounded-xl text-center">
                            <p className="text-[11px] text-amber-800 font-medium">No rooms allocated yet. Please select room(s) from the dropdown above.</p>
                          </div>
                        )}
                      </div>

                      {/* Submit Button */}
                      <div className="col-span-2 pt-1.5">
                        <button
                          type="submit"
                          disabled={updatingBooking}
                          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 rounded-xl text-xs transition flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          {updatingBooking ? <Loader className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                          Save Booking Details
                        </button>
                      </div>
                    </div>
                  </form>
                )}
              </div>

              {/* Quick Actions (WhatsApp Chat) */}
              <div className="w-full">
                <button
                  type="button"
                  onClick={() => {
                    let phone = selectedReg.whatsappNumber || selectedReg.whatsAppNumber || '';
                    const cleanedPhone = phone.replace(/\D/g, '');
                    let formattedPhone = cleanedPhone;
                    if (formattedPhone.startsWith('0')) {
                      formattedPhone = '94' + formattedPhone.substring(1);
                    }
                    const guestName = selectedReg.guestName || 'Guest';
                    const booking = getBookingForReg(selectedReg.id);
                    const bookingNumber = booking?.bookingNumber || ('SV-' + (1000 + selectedReg.id));
                    const checkIn = selectedReg.checkInDate || '';
                    const checkOut = selectedReg.checkOutDate || '';
                    const roomType = booking?.roomType || selectedReg.roomType || 'Standard Room';
                    const adults = selectedReg.adults || booking?.adults || 1;
                    const children = selectedReg.children || booking?.children || 0;
                    const guestsStr = `${adults} Adult${adults > 1 ? 's' : ''}${children > 0 ? `, ${children} Child${children > 1 ? 'ren' : ''}` : ''}`;
                    const bCurr = getBookingCurrency(booking || selectedReg);
                    const totalPrice = parseFloat(booking?.totalAmount || selectedReg.totalAmount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                    
                    const message = `Hi ${guestName}, how are you? 😊🌴\n\nCould you please let us know what time you’re planning to arrive for check-in? We’ll be delighted to welcome you! 🌺✨\n\n📋 *Reservation Details:*\n🔖 • *Booking Reference:* ${bookingNumber}\n📅 • *Check-in Date:* ${checkIn}\n📅 • *Check-out Date:* ${checkOut}\n🛏️ • *Room Type:* ${roomType}\n👥 • *Number of Guests:* ${guestsStr}\n💰 • *Total Price:* ${bCurr} ${totalPrice}\n\n📲 Once you arrive at the hotel, please enter your *Booking Reference number* in the *Auto Fill section of the QR Check-in Form*, and then complete the remaining details. It will make your check-in process smooth & fast! 😊🏨\n\n⚠️ *Remark:* Foreign currency will be converted to LKR using the *exchange rate on the day of payment*.\n\nThank you, and we look forward to welcoming you to *Serene Villa (Pvt) Ltd - Hiriketiya*! 🌴🌺\n\nWarm regards,\n*Reservation Department*\nSerene Villa (Pvt) Ltd - Hiriketiya`;
                    
                    window.open(`https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodeURIComponent(message)}`, '_blank');
                  }}
                  className="w-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 font-bold py-2.5 px-3 rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <MessageSquare size={14} className="text-blue-700" /> WhatsApp Chat
                </button>
              </div>

              {/* Uploaded Documents */}
              <div className="space-y-2 text-xs bg-slate-50/50 border border-slate-100/50 p-3.5 rounded-xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Uploaded Documents</h4>
                  <label className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 px-2.5 py-1 rounded-lg transition cursor-pointer shadow-2xs">
                    {uploadingPhoto ? <Loader size={11} className="animate-spin text-emerald-600" /> : <FileDown size={11} />}
                    {selectedReg.passportFrontPath || selectedReg.guestPhotoPath ? 'Upload New Photo' : 'Upload Photo'}
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handlePassportPhotoUpload} 
                      className="hidden" 
                      disabled={uploadingPhoto}
                    />
                  </label>
                </div>

                <div className="space-y-2 pt-1">
                  {/* Passport Photo Bar */}
                  <div className="space-y-1">
                    <p className="text-[10px] text-slate-400 uppercase tracking-wide font-bold">Passport / NIC Photo</p>
                    {selectedReg.passportFrontPath || selectedReg.guestPhotoPath ? (
                      <div 
                        onClick={() => setSelectedSlipPreview({
                          id: 'passport-nic',
                          paymentType: 'Passport / NIC Document',
                          paidDate: 'Guest Profile Attachment',
                          slipUrl: getPhotoUrl(selectedReg.passportFrontPath || selectedReg.guestPhotoPath),
                          fileName: 'passport_document.png',
                          bankKey: 'USD_PB' // default fallback so preview details don't crash
                        })}
                        className="flex items-center justify-between p-2.5 bg-emerald-50/40 hover:bg-emerald-50/70 border border-emerald-200/60 rounded-xl shadow-2xs cursor-pointer transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-10 w-14 rounded-lg overflow-hidden border border-emerald-200 shrink-0 bg-white shadow-2xs">
                            <img 
                              src={getPhotoUrl(selectedReg.passportFrontPath || selectedReg.guestPhotoPath)} 
                              alt="Passport Document"
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.target.style.display = 'none';
                              }}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 text-xs truncate">Passport / NIC Document</p>
                            <span className="inline-flex items-center gap-1 mt-0.5 text-[9px] font-extrabold text-emerald-700 bg-emerald-100/90 px-2 py-0.5 rounded-full border border-emerald-300/50">
                              <CheckCircle size={10} className="text-emerald-600" /> Click to View Document
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/90 px-2 py-0.5 rounded-lg shrink-0">
                          View
                        </span>
                      </div>
                    ) : (
                      <div className="p-2.5 bg-white border border-slate-200 rounded-xl text-slate-400 text-xs italic flex items-center gap-2">
                        <FileText size={14} className="text-slate-300" /> No document uploaded
                      </div>
                    )}
                  </div>

                  {/* Bank Payment Slips Section */}
                  {(() => {
                    const bKey = getSlipStorageKey(associatedBooking, selectedReg);
                    const bookingSlips = allBankSlips[bKey] || [];

                    if (bookingSlips.length === 0) return null;

                    return (
                      <div className="space-y-1.5 pt-1.5 border-t border-slate-100/80">
                        <p className="text-[10px] text-slate-400 uppercase tracking-wide font-bold">
                          Bank Payment Slip / Receipt ({bookingSlips.length})
                        </p>
                        <div className="space-y-1.5">
                          {bookingSlips.map((slip) => {
                            const bd = BANK_ACCOUNTS[slip.bankKey] || BANK_ACCOUNTS.USD_PB;
                            const isPdf = slip.slipUrl?.startsWith('data:application/pdf');

                            return (
                              <div 
                                key={slip.id}
                                onClick={() => setSelectedSlipPreview(slip)}
                                className="flex items-center justify-between p-2 bg-emerald-50/40 hover:bg-emerald-50/70 border border-emerald-200/60 rounded-xl shadow-2xs cursor-pointer transition"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="h-10 w-14 rounded-lg overflow-hidden border border-emerald-200 shrink-0 bg-white shadow-2xs flex items-center justify-center">
                                    {isPdf ? (
                                      <FileText size={18} className="text-emerald-700" />
                                    ) : (
                                      <img 
                                        src={slip.slipUrl} 
                                        alt="Bank Slip"
                                        className="w-full h-full object-cover"
                                      />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded text-[8.5px] font-extrabold">{slip.paymentType}</span>
                                      <p className="font-bold text-slate-800 text-xs truncate">{bd.bankName}</p>
                                    </div>
                                    <span className="inline-flex items-center gap-1 mt-0.5 text-[9px] font-bold text-slate-500">
                                      Paid: {slip.paidDate} • Click to View
                                    </span>
                                  </div>
                                </div>
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/90 px-2 py-0.5 rounded-lg shrink-0">
                                  View
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>





              {/* Other Options Dropdown directly above payments area */}
              {associatedBooking && (
                <div className="relative pt-4 border-t border-slate-100/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wide font-black flex items-center gap-1">
                      OTHER OPTIONS
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowOtherOptions(!showOtherOptions)}
                      className="flex items-center gap-1 text-[10px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border border-slate-200 px-2.5 py-1 rounded-lg transition cursor-pointer shadow-2xs"
                    >
                      <span className="text-[11px] font-bold">{showOtherOptions ? '−' : '+'}</span> Options
                    </button>
                  </div>

                  {showOtherOptions && (
                    <div className="absolute right-0 mt-1 w-40 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-30 animate-in fade-in slide-in-from-top-1 duration-100">
                      <button
                        type="button"
                        onClick={() => {
                          const baseCurrency = associatedBooking?.currency || selectedReg?.currency || 'USD';
                          setDiscountForm({
                            amount: '',
                            currencyCode: baseCurrency,
                            remarks: ''
                          });
                          setShowDiscountModal(true);
                          setShowOtherOptions(false);
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 transition font-medium"
                      >
                        Discount
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const baseCheckOut = associatedBooking?.checkOutDate || selectedReg?.checkOutDate || new Date().toISOString().split('T')[0];
                          const dateObj = new Date(baseCheckOut);
                          if (isNaN(dateObj.getTime())) {
                            dateObj.setTime(Date.now());
                          }
                          dateObj.setDate(dateObj.getDate() + 1);
                          const nextDay = dateObj.toISOString().split('T')[0];
                          
                          const baseCurrency = associatedBooking?.currency || selectedReg?.currency || 'USD';
                          
                          // Pre-populate allocatedRooms from parent booking roomPrices or roomNumber/roomType
                          let initialAllocated = [];
                          if (associatedBooking?.roomPrices) {
                            try {
                              const p = typeof associatedBooking.roomPrices === 'string' ? JSON.parse(associatedBooking.roomPrices) : associatedBooking.roomPrices;
                              if (Array.isArray(p) && p.length > 0) {
                                initialAllocated = p.map(item => {
                                  const rNum = cleanRoomNumber(item.roomNumber || item.roomNum || '');
                                  const rType = item.roomType || rooms.find(r => cleanRoomNumber(r.roomNumber) === rNum)?.roomType || 'Deluxe Room';
                                  const parentNights = parseFloat(associatedBooking?.numberOfNights || selectedReg?.numberOfNights || 1) || 1;
                                  const rawPrice = parseFloat(item.price || item.rate || 0);
                                  const perNightRate = (item.rate != null && item.rate !== '' && !isNaN(item.rate)) ? parseFloat(item.rate) : (rawPrice / parentNights);
                                  const cleanRate = isNaN(perNightRate) ? 0 : parseFloat(perNightRate.toFixed(2));
                                  return {
                                    roomNumber: rNum,
                                    roomType: rType,
                                    rate: cleanRate,
                                    price: cleanRate, // 1 night = rate * 1
                                    selected: true
                                  };
                                }).filter(item => Boolean(item.roomNumber));
                              }
                            } catch(e) {}
                          }

                          if (initialAllocated.length === 0) {
                            const rawRoomNums = String(associatedBooking?.roomNumber || selectedReg?.roomNumber || '')
                              .split(',')
                              .map(r => cleanRoomNumber(r))
                              .filter(Boolean);
                            const rawRoomTypes = String(associatedBooking?.roomType || selectedReg?.roomType || '')
                              .split(',')
                              .map(t => t.trim())
                              .filter(Boolean);
                            const parentNights = parseFloat(associatedBooking?.numberOfNights || selectedReg?.numberOfNights || 1) || 1;
                            const totalAmt = parseFloat(associatedBooking?.totalAmount || associatedBooking?.amount || selectedReg?.totalAmount || 0);
                            const count = Math.max(rawRoomNums.length, rawRoomTypes.length, 1);
                            const avgPerRoomPerNight = count > 0 && parentNights > 0 ? parseFloat((totalAmt / (count * parentNights)).toFixed(2)) : 0;

                            for (let i = 0; i < count; i++) {
                              const rNum = cleanRoomNumber(rawRoomNums[i] || rawRoomNums[0] || '101');
                              const rType = rawRoomTypes[i] || (rawRoomTypes[0] || (rooms.find(r => cleanRoomNumber(r.roomNumber) === rNum)?.roomType || 'Deluxe Room'));
                              initialAllocated.push({
                                roomNumber: rNum,
                                roomType: rType,
                                rate: avgPerRoomPerNight,
                                price: avgPerRoomPerNight,
                                selected: true
                              });
                            }
                          }

                          const totalExtraSum = initialAllocated.reduce((sum, r) => sum + (r.selected ? (parseFloat(r.price) || 0) : 0), 0);
                          const defaultRoom = initialAllocated.map(r => r.roomNumber).join(', ');

                          setExtraNightForm({
                            amount: totalExtraSum > 0 ? totalExtraSum.toFixed(2) : '',
                            currencyCode: baseCurrency,
                            paymentMethod: 'Cash',
                            remarks: 'Extra night addition',
                            room: defaultRoom,
                            allocatedRooms: initialAllocated,
                            checkInDate: baseCheckOut,
                            checkOutDate: nextDay,
                            numberOfNights: 1
                          });
                          setShowExtraNightModal(true);
                          setShowOtherOptions(false);
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 transition border-t border-slate-100 font-medium"
                      >
                        Extra Night
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const baseCurrency = associatedBooking?.currency || selectedReg?.currency || 'USD';
                          let initialAllocated = [];

                          if (associatedBooking?.roomPrices) {
                            try {
                              const p = typeof associatedBooking.roomPrices === 'string' ? JSON.parse(associatedBooking.roomPrices) : associatedBooking.roomPrices;
                              if (Array.isArray(p) && p.length > 0) {
                                initialAllocated = p.map(item => {
                                  const rNum = cleanRoomNumber(item.roomNumber || item.roomNum || '');
                                  const rType = item.roomType || rooms.find(r => cleanRoomNumber(r.roomNumber) === rNum)?.roomType || 'Deluxe Room';
                                  const parentNights = parseFloat(associatedBooking?.numberOfNights || selectedReg?.numberOfNights || 1) || 1;
                                  const rawPrice = parseFloat(item.price || item.rate || 0);
                                  const perNightRate = (item.rate != null && item.rate !== '' && !isNaN(item.rate)) ? parseFloat(item.rate) : (rawPrice / parentNights);
                                  const cleanRate = isNaN(perNightRate) ? 0 : parseFloat(perNightRate.toFixed(2));
                                  return {
                                    roomNumber: rNum,
                                    roomType: rType,
                                    price: cleanRate > 0 ? cleanRate.toFixed(2) : '',
                                    rate: cleanRate,
                                    selected: true
                                  };
                                }).filter(item => Boolean(item.roomNumber));
                              }
                            } catch(e) {}
                          }

                          if (initialAllocated.length === 0) {
                            const rawRoomNums = String(associatedBooking?.roomNumber || selectedReg?.roomNumber || '')
                              .split(',')
                              .map(r => cleanRoomNumber(r))
                              .filter(Boolean);
                            const rawRoomTypes = String(associatedBooking?.roomType || selectedReg?.roomType || '')
                              .split(',')
                              .map(t => t.trim())
                              .filter(Boolean);
                            const parentNights = parseFloat(associatedBooking?.numberOfNights || selectedReg?.numberOfNights || 1) || 1;
                            const totalAmt = parseFloat(associatedBooking?.totalAmount || associatedBooking?.amount || selectedReg?.totalAmount || 0);
                            const count = Math.max(rawRoomNums.length, rawRoomTypes.length, 1);
                            const avgPerRoomPerNight = count > 0 && parentNights > 0 ? parseFloat((totalAmt / (count * parentNights)).toFixed(2)) : 0;

                            for (let i = 0; i < count; i++) {
                              const rNum = cleanRoomNumber(rawRoomNums[i] || rawRoomNums[0] || '101');
                              const rType = rawRoomTypes[i] || (rawRoomTypes[0] || (rooms.find(r => cleanRoomNumber(r.roomNumber) === rNum)?.roomType || 'Deluxe Room'));
                              initialAllocated.push({
                                roomNumber: rNum,
                                roomType: rType,
                                price: avgPerRoomPerNight > 0 ? avgPerRoomPerNight.toFixed(2) : '',
                                rate: avgPerRoomPerNight,
                                selected: true
                              });
                            }
                          }

                          const totalExtraSum = initialAllocated.reduce((sum, r) => sum + (r.selected ? (parseFloat(r.price) || 0) : 0), 0);
                          const defaultRoom = initialAllocated.map(r => r.roomNumber).join(', ');

                          setExtraPersonForm({
                            amount: totalExtraSum > 0 ? totalExtraSum.toFixed(2) : '',
                            currencyCode: baseCurrency,
                            paymentMethod: 'Cash',
                            remarks: 'Extra person bed charge',
                            room: defaultRoom,
                            allocatedRooms: initialAllocated
                          });
                          setShowExtraPersonModal(true);
                          setShowOtherOptions(false);
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 transition border-t border-slate-100 font-medium"
                      >
                        One Person
                      </button>
                    </div>
                  )}

                  {/* List of Extra Bookings / Other Options with direct Invoice / Receipt Generation */}
                  {(() => {
                    const baseB = bookings.find(b => b.guestRegistrationId === selectedReg.id && (!b.bookingNumber || !b.bookingNumber.includes('/'))) || associatedBooking;
                    const baseBNum = baseB?.bookingNumber || selectedReg?.bookingNumber;
                    const cleanPassport = (selectedReg?.passportNumber || '').trim().toLowerCase();
                    const cleanGuestName = (selectedReg?.guestName || '').trim().toLowerCase();

                    const extraBookings = bookings.filter(b => {
                      if (!selectedReg) return false;
                      const hasRegMatch = b.guestRegistrationId === selectedReg.id && b.bookingNumber && b.bookingNumber.includes('/');
                      const hasPrefixMatch = baseBNum && b.bookingNumber && b.bookingNumber.startsWith(baseBNum + '/');
                      const hasPassportMatch = cleanPassport && b.bookingNumber && b.bookingNumber.toLowerCase().startsWith(cleanPassport + '/');
                      const hasNameMatch = cleanGuestName && b.guestName && b.guestName.trim().toLowerCase() === cleanGuestName && b.bookingNumber && b.bookingNumber.includes('/');
                      return hasRegMatch || hasPrefixMatch || hasPassportMatch || hasNameMatch;
                    });
                    const hasDiscount = extraBookings.some(b => b.bookingNumber?.includes('/DISC'));

                    return (
                      <div className="space-y-2 pt-1">
                        {hasDiscount && baseB && (
                          <div className="flex items-center justify-between p-2.5 bg-blue-50/60 border border-blue-200/80 rounded-xl text-xs">
                            <div>
                              <div className="flex items-center gap-1.5 mb-0.5">
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                                  Original Bill
                                </span>
                                <span className="font-mono font-bold text-slate-800 text-[11px]">
                                  {baseB.bookingNumber}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-500 font-medium">
                                Total: <span className="font-bold text-blue-700">{getBookingCurrency(baseB, selectedReg, bookingForm)} {parseFloat(baseB.totalAmount || baseB.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span> (Before Discount)
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const origPaymentMock = {
                                  id: `orig-${baseB.id}`,
                                  bookingId: baseB.id,
                                  amount: 0,
                                  amountInCurrency: 0,
                                  currencyCode: getBookingCurrency(baseB, selectedReg, bookingForm),
                                  currency: getBookingCurrency(baseB, selectedReg, bookingForm),
                                  paymentMethod: 'Original Bill',
                                  paymentDate: new Date().toISOString().split('T')[0],
                                  paymentType: 'ORIGINAL_BILL',
                                  referenceNumber: baseB.bookingNumber,
                                  remarks: 'Original Reservation Invoice (Before Discount)'
                                };
                                setSelectedPaymentForReceipt(origPaymentMock);
                                setReceiptData({
                                  receiptNumber: `INV-${(baseB.bookingNumber || selectedReg.bookingNumber || 'SV').replace('/', '-')}-ORIG`,
                                  generatedAt: new Date().toISOString(),
                                  guestName: selectedReg.guestName,
                                  bookingRef: baseB.bookingNumber,
                                  roomNumber: baseB.roomNumber,
                                  totalAmount: baseB.totalAmount || baseB.amount || 0,
                                  bookingCurrency: getBookingCurrency(baseB, selectedReg, bookingForm)
                                });
                                setShowReceiptModal(true);
                              }}
                              className="text-blue-700 hover:text-blue-800 font-extrabold flex items-center gap-1 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 px-2.5 py-1 rounded-lg transition cursor-pointer shadow-2xs text-[11px]"
                            >
                              <Receipt className="h-3.5 w-3.5" /> Original Invoice
                            </button>
                          </div>
                        )}
                        <div className="space-y-1.5">
                          {extraBookings.map((extraB) => {
                            const isExtraNight = extraB.bookingNumber.includes('/1N');
                            const isExtraPerson = extraB.bookingNumber.includes('/1P');
                            const isDiscount = extraB.bookingNumber.includes('/DISC');
                            const badgeTitle = isExtraNight ? 'Extra Night' : isExtraPerson ? 'One Person' : isDiscount ? 'Discount' : 'Extra Option';
                            const badgeColor = isExtraNight ? 'bg-amber-100 text-amber-800' : isExtraPerson ? 'bg-purple-100 text-purple-800' : 'bg-emerald-100 text-emerald-800';
                            const isBillPaid = extraB.paymentStatus === 'Paid';

                            return (
                              <div key={extraB.id} className="relative p-3 bg-white border border-slate-200/90 rounded-xl shadow-2xs hover:shadow-xs transition">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${badgeColor}`}>
                                        {badgeTitle}
                                      </span>
                                      <span className="font-mono font-bold text-slate-800 text-[11px]">
                                        {extraB.bookingNumber}
                                      </span>
                                      {(isExtraNight || isExtraPerson) && pendingChargeDeletionIds.includes(extraB.id) && (
                                        <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                                          Pending Admin Approval
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[10px] text-slate-500 font-medium">
                                      Room: <span className="font-bold text-slate-700">{extraB.roomNumber || 'N/A'}</span> • Amount: <span className="font-bold text-emerald-700">{getBookingCurrency(extraB, selectedReg, bookingForm)} {parseFloat(extraB.totalAmount || extraB.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                                    </p>
                                  </div>

                                  {/* Top Corner Paid/Unpaid Status & Invoice Actions */}
                                  <div className="flex items-center gap-1.5 flex-shrink-0">
                                    {(isExtraNight || isExtraPerson) && !pendingChargeDeletionIds.includes(extraB.id) && (
                                      <button
                                        type="button"
                                        title={user?.role === 'ADMIN' ? 'Delete Charge (Admin)' : 'Request Charge Deletion'}
                                        onClick={() => setChargeDeleteModal({ open: true, booking: extraB, reason: '', submitting: false })}
                                        className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-200 transition cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                    {!isDiscount && (
                                      isBillPaid ? (
                                        <span
                                          title="This bill is marked as Paid (Locked & Handed Over to Accountant)"
                                          className="inline-flex items-center gap-1 text-[9px] font-black uppercase px-2.5 py-1 rounded-lg border bg-emerald-50 text-emerald-800 border-emerald-300 select-none shadow-2xs"
                                        >
                                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                                          ✓ Paid
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          title="Click to mark as Paid & Handover to Accountant"
                                          onClick={async () => {
                                            const confirmed = await showConfirm({
                                              title: `Mark ${badgeTitle} as PAID?`,
                                              message: `Are you sure you want to mark ${badgeTitle} (${extraB.bookingNumber}) as PAID?\n\nThis will record the payment, hand it over to the Accountant, and permanently lock the bill.`,
                                              confirmText: 'Yes, Mark as Paid',
                                              cancelText: 'Cancel',
                                              type: 'confirm'
                                            });
                                            if (!confirmed) return;
                                            try {
                                              // 1. Update Booking Payment Status to Paid
                                              const res = await fetch(`${API_BASE}/bookings/${extraB.id}/payment-status?paymentStatus=Paid`, {
                                                method: 'PUT'
                                              });
                                              if (!res.ok) throw new Error('Failed to update booking status');
                                              
                                              // 2. Automatically create a Payment record submitted to Accountant
                                              const bCurr = getBookingCurrency(extraB, selectedReg, bookingForm);
                                              const exRate = parseFloat(associatedBooking?.exchangeRate || bookingForm.exchangeRate || 1);
                                              const extraAmount = parseFloat(extraB.totalAmount || extraB.amount || 0);
                                              const extraAmountLkr = bCurr === 'LKR' ? extraAmount : (extraAmount * exRate);
                                              
                                              let detectedMethod = extraB.paymentMethod;
                                              if (!detectedMethod && extraB.remarks) {
                                                const m = extraB.remarks.match(/Payment Method:\s*([A-Za-z\s/]+)/i);
                                                if (m && m[1]) detectedMethod = m[1].trim();
                                              }
                                              if (!detectedMethod) detectedMethod = 'Cash';

                                              const paymentPayload = {
                                                bookingId: extraB.id,
                                                guestRegistrationId: selectedReg.id,
                                                propertyId: extraB.propertyId || currentProperty?.id || 2,
                                                amount: extraAmount,
                                                amountInCurrency: extraAmount,
                                                currency: bCurr,
                                                currencyCode: bCurr,
                                                exchangeRate: exRate,
                                                amountLkr: extraAmountLkr,
                                                convertedAmountLkr: extraAmountLkr,
                                                paymentMethod: detectedMethod,
                                                paymentType: 'ADVANCE',
                                                isAdvancePayment: false,
                                                referenceNumber: extraB.bookingNumber,
                                                receiptNumber: null,
                                                remarks: extraB.remarks || `${badgeTitle} Settled`,
                                                accountantTransferStatus: 'PENDING',
                                                sentToAccountantAt: new Date().toISOString()
                                              };

                                              await fetch(`${API_BASE}/payments/advance`, {
                                                method: 'POST',
                                                headers: { 'Content-Type': 'application/json' },
                                                body: JSON.stringify(paymentPayload)
                                              });

                                              // Synchronize local state
                                              setBookings(prev => prev.map(b => b.id === extraB.id ? { ...b, paymentStatus: 'Paid' } : b));
                                              fetchAdvancePayments(associatedBooking?.id || selectedReg.id);
                                              fetchRegistrations();
                                              await showAlert({
                                                title: 'Payment Recorded',
                                                message: `${badgeTitle} (${extraB.bookingNumber}) marked as PAID and handed over to Accountant successfully!`,
                                                type: 'success'
                                              });
                                            } catch (err) {
                                              console.error('Failed to update extra bill payment status:', err);
                                              await showAlert({
                                                title: 'Update Failed',
                                                message: 'Error updating payment status: ' + err.message,
                                                type: 'danger'
                                              });
                                            }
                                          }}
                                          className="inline-flex items-center gap-1.5 text-[9px] font-black uppercase px-2.5 py-1 rounded-lg border transition cursor-pointer shadow-2xs bg-amber-50 text-amber-800 border-amber-300 hover:bg-emerald-600 hover:text-white hover:border-emerald-600"
                                        >
                                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                          Unpaid (Click to Pay)
                                        </button>
                                      )
                                    )}

                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (isDiscount) {
                                          const baseB = bookings.find(b => b.guestRegistrationId === selectedReg.id && (!b.bookingNumber || !b.bookingNumber.includes('/'))) || associatedBooking;
                                          const detectedCurr = getBookingCurrency(baseB || associatedBooking || extraB, selectedReg, bookingForm);
                                          const detectedExRate = parseFloat(baseB?.exchangeRate || associatedBooking?.exchangeRate || bookingForm?.exchangeRate || 1);

                                          const discPaymentMock = {
                                            id: `disc-${extraB.id}`,
                                            bookingId: baseB?.id || selectedReg.id,
                                            amount: 0,
                                            amountInCurrency: 0,
                                            currencyCode: detectedCurr,
                                            currency: detectedCurr,
                                            exchangeRate: detectedExRate,
                                            paymentMethod: 'Discount Adjusted',
                                            paymentDate: new Date().toISOString().split('T')[0],
                                            paymentType: 'DISCOUNT_ADJUSTED',
                                            referenceNumber: `${baseB?.bookingNumber || selectedReg.bookingNumber || 'SV'}-DISC`,
                                            remarks: extraB.remarks || 'Discount Applied Invoice'
                                          };
                                          setSelectedPaymentForReceipt(discPaymentMock);
                                          setReceiptData({
                                            receiptNumber: `INV-${(baseB?.bookingNumber || selectedReg.bookingNumber || 'SV').replace('/', '-')}-ADJ`,
                                            generatedAt: new Date().toISOString(),
                                            guestName: selectedReg.guestName,
                                            bookingRef: baseB?.bookingNumber || selectedReg.bookingNumber,
                                            roomNumber: baseB?.roomNumber || selectedReg.roomNumber,
                                            totalAmount: parseFloat(baseB?.totalAmount || selectedReg.totalAmount || bookingForm.amount || 0),
                                            bookingCurrency: detectedCurr
                                          });
                                        } else {
                                          let detectedMethod = extraB.paymentMethod;
                                          if (!detectedMethod && extraB.remarks) {
                                            const m = extraB.remarks.match(/Payment Method:\s*([A-Za-z\s/]+)/i);
                                            if (m && m[1]) detectedMethod = m[1].trim();
                                          }
                                          if (!detectedMethod) detectedMethod = 'Cash';

                                          const isPaidSub = extraB.paymentStatus === 'Paid';
                                          const subTotal = parseFloat(extraB.totalAmount || extraB.amount || 0);
                                          let realPayment = null;
                                          let officialReceiptNum = isPaidSub ? 'PENDING' : 'DRAFT / UNPAID';
                                          try {
                                            const pRes = await fetch(`${API_BASE}/payments/booking/${extraB.id}`);
                                            if (pRes.ok) {
                                              const pList = await pRes.json();
                                              if (Array.isArray(pList) && pList.length > 0) {
                                                setSubBookingPayments(pList);
                                                realPayment = pList[pList.length - 1];
                                                officialReceiptNum = realPayment.receiptNumber;
                                                if (!officialReceiptNum || !/^\d{2}-\d{3,}$/.test(officialReceiptNum)) {
                                                  const rRes = await fetch(`${API_BASE}/receipts/payment/${realPayment.id}`, { method: 'POST' });
                                                  if (rRes.ok) {
                                                    const rData = await rRes.json();
                                                    if (rData?.receiptNumber) officialReceiptNum = rData.receiptNumber;
                                                  }
                                                }
                                              }
                                            }
                                          } catch (err) { console.error(err); }

                                          const subPaymentObj = realPayment || {
                                            id: `extra-${extraB.id}`,
                                            bookingId: extraB.id,
                                            amount: isPaidSub ? subTotal : 0,
                                            amountInCurrency: isPaidSub ? subTotal : 0,
                                            currencyCode: getBookingCurrency(extraB, selectedReg, bookingForm),
                                            currency: getBookingCurrency(extraB, selectedReg, bookingForm),
                                            paymentMethod: detectedMethod,
                                            paymentDate: new Date().toISOString().split('T')[0],
                                            paymentType: 'ADVANCE',
                                            paymentStatus: extraB.paymentStatus || 'Unpaid',
                                            referenceNumber: extraB.bookingNumber,
                                            remarks: extraB.remarks || `${badgeTitle} Bill`
                                          };
                                          setSelectedPaymentForReceipt(subPaymentObj);
                                          setReceiptData({
                                            receiptNumber: officialReceiptNum || 'DRAFT / UNPAID',
                                            generatedAt: realPayment?.createdAt || new Date().toISOString(),
                                            guestName: selectedReg.guestName,
                                            bookingRef: extraB.bookingNumber,
                                            roomNumber: extraB.roomNumber,
                                            paymentMethod: realPayment?.paymentMethod || detectedMethod,
                                            paymentStatus: extraB.paymentStatus || 'Unpaid',
                                            totalAmount: subTotal,
                                            bookingCurrency: getBookingCurrency(extraB, selectedReg, bookingForm)
                                          });
                                        }
                                        setShowReceiptModal(true);
                                      }}
                                      className="text-emerald-700 hover:text-emerald-800 font-extrabold flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-2.5 py-1 rounded-lg transition cursor-pointer shadow-2xs text-[11px]"
                                    >
                                      <Receipt className="h-3.5 w-3.5" /> {isDiscount ? 'Adjusted Invoice' : 'Invoice'}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Unified Payment Form */}
              {associatedBooking ? (
                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Receipt className="h-4 w-4 text-emerald-600" /> Payments
                  </h4>

                  {/* Payment Summary Card */}
                  {(() => {
                    const isForeignGuest = (selectedReg?.country && selectedReg.country.toLowerCase() !== 'sri lanka') || (selectedReg?.nationality && selectedReg.nationality.toLowerCase() !== 'sri lankan');
                    
                    const cleanPassport = (selectedReg?.passportNumber || '').trim().toLowerCase();
                    const cleanGuestName = (selectedReg?.guestName || '').trim().toLowerCase();

                    const relatedBookings = bookings.filter(b => {
                      if (!selectedReg) return false;
                      if (b.guestRegistrationId === selectedReg.id) return true;
                      const baseBNum = associatedBooking?.bookingNumber || selectedReg?.bookingNumber;
                      if (baseBNum && b.bookingNumber && (b.bookingNumber.startsWith(baseBNum + '/') || b.bookingNumber === baseBNum)) {
                        return true;
                      }
                      if (cleanPassport && b.bookingNumber && b.bookingNumber.toLowerCase().startsWith(cleanPassport + '/')) {
                        return true;
                      }
                      if (cleanGuestName && b.guestName && b.guestName.trim().toLowerCase() === cleanGuestName && b.bookingNumber && b.bookingNumber.includes('/')) {
                        return true;
                      }
                      return false;
                    });
                    const baseBookingItem = relatedBookings.find(b => !b.bookingNumber || !b.bookingNumber.includes('/'));
                    const discBookings = relatedBookings.filter(b => b.bookingNumber && b.bookingNumber.includes('/DISC'));
                    const extraItems = relatedBookings.filter(b => b.bookingNumber && b.bookingNumber.includes('/') && !b.bookingNumber.includes('/DISC'));

                    const baseAmount = baseBookingItem 
                      ? (parseFloat(baseBookingItem.totalAmount || baseBookingItem.amount || 0))
                      : parseFloat(associatedBooking?.totalAmount || bookingForm.amount || selectedReg?.totalAmount || 0);

                    const validBaseAmount = (!isNaN(baseAmount) && baseAmount > 0)
                      ? baseAmount
                      : parseFloat(selectedReg?.totalAmount || 0);

                    const totalDiscountDeduction = discBookings.reduce((sum, b) => sum + Math.abs(parseFloat(b.totalAmount || b.amount || 0)), 0);
                    const totalExtraCharges = extraItems.reduce((sum, b) => sum + Math.abs(parseFloat(b.totalAmount || b.amount || 0)), 0);
                    
                    // Base Net Total is strictly Base Amount minus Discount
                    const baseNetAmt = Math.max(0, validBaseAmount - totalDiscountDeduction);

                    // Smartly detect booking currency
                    const bookingCurrency = getBookingCurrency(associatedBooking || baseBookingItem, selectedReg, bookingForm);

                    const visiblePays = getVisiblePayments(advancePayments);
                    const bookingExRate = parseFloat(associatedBooking?.exchangeRate || bookingForm.exchangeRate || 1);

                    let totalPaidInBookingCurrency = 0;
                    let advancePaidInBookingCurrency = 0;
                    let totalOtherChargesInBookingCurrency = 0;

                    visiblePays.forEach(p => {
                      const pCurr = (p.currencyCode || p.currency || bookingCurrency).toUpperCase();
                      const pAmt = p.amountInCurrency != null && !isNaN(p.amountInCurrency) && parseFloat(p.amountInCurrency) > 0
                        ? parseFloat(p.amountInCurrency)
                        : (p.amount != null && !isNaN(p.amount) ? parseFloat(p.amount) : 0);
                      const pLkr = parseFloat(p.convertedAmountLkr || p.amountLkr || 0);
                      const pExRate = parseFloat(p.exchangeRate) || bookingExRate || 1;
                      const otherMatch = p.remarks?.match(/\[Other Charges: ([\d.]+)\]/);
                      const otherAmt = otherMatch ? parseFloat(otherMatch[1]) : 0;

                      let convertedAmt = pAmt;
                      let otherConverted = otherAmt;
                      if (pCurr === bookingCurrency.toUpperCase()) {
                        convertedAmt = pAmt;
                        otherConverted = otherAmt;
                      } else if (bookingCurrency.toUpperCase() === 'LKR') {
                        convertedAmt = pLkr > 0 ? pLkr : (pAmt * pExRate);
                        otherConverted = otherAmt * pExRate;
                      } else {
                        if (pExRate > 0) {
                          convertedAmt = (pLkr > 0 ? pLkr : pAmt) / pExRate;
                          otherConverted = otherAmt / pExRate;
                        }
                      }

                      totalPaidInBookingCurrency += convertedAmt;
                      totalOtherChargesInBookingCurrency += otherConverted;
                      if (p.paymentType === 'ADVANCE' || p.isAdvancePayment) {
                        advancePaidInBookingCurrency += convertedAmt;
                      }
                    });

                    const netBasePayable = Math.max(0, baseNetAmt - totalOtherChargesInBookingCurrency);
                    const bal = Math.max(0, netBasePayable - totalPaidInBookingCurrency);
                    let pStatus = 'Unpaid';
                    if (netBasePayable > 0 && bal <= 0.01) pStatus = 'Paid';
                    else if (totalPaidInBookingCurrency > 0) pStatus = 'Partially Paid';
                    else if (associatedBooking?.paymentStatus === 'Paid' && totalPaidInBookingCurrency === 0 && netBasePayable === 0) pStatus = 'Paid';

                    return (
                      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-xs space-y-2.5 text-xs">
                        {/* Header & Status */}
                        <div className="flex justify-between items-center pb-2.5 border-b border-slate-100">
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Financial Summary</span>
                          <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wide flex items-center gap-1 ${
                            pStatus === 'Paid' ? 'bg-emerald-100 text-emerald-800'
                            : pStatus === 'Partially Paid' ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${
                              pStatus === 'Paid' ? 'bg-emerald-600'
                              : pStatus === 'Partially Paid' ? 'bg-amber-600'
                              : 'bg-rose-600'
                            }`} />
                            {pStatus}
                          </span>
                        </div>

                        {/* Original Base Rate */}
                        <div className="flex justify-between items-center text-slate-600 py-0.5 font-medium">
                          <span>Base Reservation Charges</span>
                          <span className={`font-mono font-bold ${(totalDiscountDeduction > 0 || totalOtherChargesInBookingCurrency > 0) ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                            {baseAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} {bookingCurrency}
                          </span>
                        </div>

                        {/* Approved Discount Item (Applies strictly to Base Final Bill) */}
                        {totalDiscountDeduction > 0 && (
                          <div className="flex justify-between items-center text-rose-700 bg-rose-50/70 px-3 py-1.5 rounded-xl border border-rose-100">
                            <span className="flex items-center gap-1.5 font-semibold text-[11px]">
                              <Tag size={13} className="text-rose-600" />
                              Approved Discount
                            </span>
                            <span className="font-mono font-black text-rose-700">
                              -{totalDiscountDeduction.toLocaleString('en-US', { minimumFractionDigits: 2 })} {bookingCurrency}
                            </span>
                          </div>
                        )}

                        {/* Other Charges Deductions */}
                        {totalOtherChargesInBookingCurrency > 0 && (
                          <div className="flex justify-between items-center text-amber-800 bg-amber-50/70 px-3 py-1.5 rounded-xl border border-amber-200/80">
                            <span className="flex items-center gap-1.5 font-semibold text-[11px]">
                              <Receipt size={13} className="text-amber-700" />
                              Other Charges / Deductions
                            </span>
                            <span className="font-mono font-black text-amber-800">
                              -{totalOtherChargesInBookingCurrency.toLocaleString('en-US', { minimumFractionDigits: 2 })} {bookingCurrency}
                            </span>
                          </div>
                        )}

                        {/* Net Base Total */}
                        {(totalDiscountDeduction > 0 || totalOtherChargesInBookingCurrency > 0) && (
                          <div className="flex justify-between items-center font-bold text-slate-800 border-t border-dashed border-slate-200/80 pt-2">
                            <span className="text-[11px] font-bold text-slate-700">Net Base Payable:</span>
                            <span className="font-mono font-extrabold text-slate-900 text-[13px]">
                              {netBasePayable.toLocaleString('en-US', { minimumFractionDigits: 2 })} {bookingCurrency}
                            </span>
                          </div>
                        )}

                        {/* Advance Payments Received */}
                        {advancePaidInBookingCurrency > 0 && (
                          <div className="flex justify-between items-center text-emerald-800 bg-emerald-50/70 px-3 py-1.5 rounded-xl border border-emerald-100">
                            <span className="flex items-center gap-1.5 font-semibold text-[11px]">
                              <ShieldCheck size={14} className="text-emerald-600" />
                              Advance Paid (Received)
                            </span>
                            <span className="font-mono font-black text-emerald-700">
                              -{advancePaidInBookingCurrency.toLocaleString('en-US', { minimumFractionDigits: 2 })} {bookingCurrency}
                            </span>
                          </div>
                        )}

                        {/* Total Paid Record */}
                        <div className="flex justify-between items-center text-slate-500 py-0.5 text-[11px] font-medium">
                          <span>Total Base Amount Received:</span>
                          <span className="font-mono font-bold text-emerald-700">
                            +{totalPaidInBookingCurrency.toLocaleString('en-US', { minimumFractionDigits: 2 })} {bookingCurrency}
                          </span>
                        </div>

                        {/* Outstanding Balance Banner */}
                        <div className="flex justify-between items-center font-extrabold border-t border-slate-100 pt-2.5 bg-slate-50 -mx-4 -mb-4 px-4 py-3 rounded-b-2xl">
                          <span className="text-slate-800 text-[11px] uppercase tracking-wider font-extrabold">Base Outstanding Balance:</span>
                          <span className={`font-mono text-sm font-black ${Math.max(0, bal) > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                            {Math.max(0, bal).toLocaleString('en-US', { minimumFractionDigits: 2 })} {bookingCurrency}
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Payment History */}
                  {getVisiblePayments(advancePayments).length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Payment History</p>
                      <div className="space-y-1.5">
                        {getVisiblePayments(advancePayments).map((payment) => {
                          const isPaymentFull = (() => {
                            const b = getBookingForReg(selectedReg?.id);
                            const tot = parseFloat(b?.totalAmount || selectedReg?.totalAmount || 0);
                            const pAmt = parseFloat(payment.amountInCurrency || payment.amount || 0);
                            const remMatch = (payment.remarks || '').toUpperCase();
                            if (remMatch.includes('ADVANCE') || remMatch.includes('ADANVE')) return false;
                            if (payment.paymentType === 'ADVANCE' || payment.isAdvancePayment) return false;
                            if (tot > 0 && pAmt < (tot - 0.05)) return false;
                            return payment.paymentType === 'FINAL' || !payment.isAdvancePayment;
                          })();

                          return (
                            <div key={payment.id} className="flex items-center justify-between p-2 bg-slate-50/50 border border-slate-100 rounded-lg text-[11px]">
                              <div>
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <p className="font-bold text-slate-800">
                                    {(payment.amountInCurrency || payment.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} {payment.currencyCode || payment.currency}
                                    <span className="text-slate-400 font-normal"> (@ {payment.exchangeRate})</span>
                                  </p>
                                  <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${
                                    isPaymentFull ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
                                  }`}>
                                    {isPaymentFull ? 'Full' : 'Advance'}
                                  </span>
                                </div>
                                <p className="text-[9px] text-slate-400 font-semibold">{payment.paymentMethod} • {payment.paymentDate}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleGenerateReceipt(payment.id)}
                                className="text-emerald-600 hover:text-emerald-700 font-extrabold flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100/80 px-2 py-1 rounded-md transition"
                              >
                                <Receipt className="h-3 w-3" /> Receipt
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Single Unified Payment Form */}
                  {(() => {
                    const isForeignGuest = (selectedReg?.country && selectedReg.country.toLowerCase() !== 'sri lanka') || (selectedReg?.nationality && selectedReg.nationality.toLowerCase() !== 'sri lankan');
                    
                    const relatedBookings = bookings.filter(b => {
                      if (!selectedReg) return false;
                      if (b.guestRegistrationId === selectedReg.id) return true;
                      const baseBNum = associatedBooking?.bookingNumber || selectedReg?.bookingNumber;
                      if (baseBNum && b.bookingNumber && (b.bookingNumber.startsWith(baseBNum + '/') || b.bookingNumber === baseBNum)) {
                        return true;
                      }
                      return false;
                    });
                    const baseBookingItem = relatedBookings.find(b => !b.bookingNumber || !b.bookingNumber.includes('/'));
                    const discBookings = relatedBookings.filter(b => b.bookingNumber && b.bookingNumber.includes('/DISC'));
                    const extraItems = relatedBookings.filter(b => b.bookingNumber && b.bookingNumber.includes('/') && !b.bookingNumber.includes('/DISC'));

                    const baseAmount = baseBookingItem 
                      ? (parseFloat(baseBookingItem.totalAmount || baseBookingItem.amount || 0))
                      : parseFloat(associatedBooking?.totalAmount || bookingForm.amount || selectedReg?.totalAmount || 0);

                    const totalDiscountDeduction = discBookings.reduce((sum, b) => sum + Math.abs(parseFloat(b.totalAmount || b.amount || 0)), 0);
                    
                    // Base Net Total is strictly Base Amount minus Discount
                    const baseNetAmt = Math.max(0, baseAmount - totalDiscountDeduction);

                    // Smart currency detection
                    const bookingCurrency = getBookingCurrency(associatedBooking || baseBookingItem, selectedReg, bookingForm);
                    const bookingExRate = parseFloat(associatedBooking?.exchangeRate || bookingForm.exchangeRate || 1);

                    const visiblePays = getVisiblePayments(advancePayments);
                    let totalPaidInBookingCurrency = 0;
                    let totalOtherChargesInBookingCurrency = 0;

                    visiblePays.forEach(p => {
                      const pCurr = (p.currencyCode || p.currency || bookingCurrency).toUpperCase();
                      const pAmt = p.amountInCurrency != null && !isNaN(p.amountInCurrency) && parseFloat(p.amountInCurrency) > 0
                        ? parseFloat(p.amountInCurrency)
                        : (p.amount != null && !isNaN(p.amount) ? parseFloat(p.amount) : 0);
                      const pLkr = parseFloat(p.convertedAmountLkr || p.amountLkr || 0);
                      const pExRate = parseFloat(p.exchangeRate) || bookingExRate || 1;
                      const otherMatch = p.remarks?.match(/\[Other Charges: ([\d.]+)\]/);
                      const otherAmt = otherMatch ? parseFloat(otherMatch[1]) : 0;

                      let convertedAmt = pAmt;
                      let otherConverted = otherAmt;
                      if (pCurr === bookingCurrency.toUpperCase()) {
                        convertedAmt = pAmt;
                        otherConverted = otherAmt;
                      } else if (bookingCurrency.toUpperCase() === 'LKR') {
                        convertedAmt = pLkr > 0 ? pLkr : (pAmt * pExRate);
                        otherConverted = otherAmt * pExRate;
                      } else {
                        if (pExRate > 0) {
                          convertedAmt = (pLkr > 0 ? pLkr : pAmt) / pExRate;
                          otherConverted = otherAmt / pExRate;
                        }
                      }

                      totalPaidInBookingCurrency += convertedAmt;
                      totalOtherChargesInBookingCurrency += otherConverted;
                    });

                    const remainingBal = Math.max(0, baseNetAmt - totalOtherChargesInBookingCurrency - totalPaidInBookingCurrency);
                    const isFullyPaid = baseNetAmt > 0 && remainingBal <= 0.01;

                    if (isFullyPaid) return (
                      <div className="flex items-center justify-center gap-2 py-3 bg-green-50 border border-green-100 rounded-xl text-xs text-green-700 font-bold">
                        <CheckCircle className="h-4 w-4" /> Base payment fully settled
                      </div>
                    );

                    // Auto-fill amount when switching to FULL tab
                    const handleTabChange = (tab) => {
                      setPaymentTab(tab);
                      let rate = 1;
                      if (associatedBooking?.exchangeRate && parseFloat(associatedBooking.exchangeRate) > 0 && bookingCurrency === (associatedBooking.currency || 'USD')) {
                        rate = parseFloat(associatedBooking.exchangeRate);
                      } else if (bookingCurrency === 'USD') {
                        rate = 300;
                      } else if (bookingCurrency === 'EUR') {
                        rate = 325;
                      } else if (bookingCurrency === 'AUD') {
                        rate = 220;
                      }
                      if (tab === 'FULL') {
                        setPaymentForm(prev => ({ ...prev, amount: remainingBal.toFixed(2), currencyCode: bookingCurrency, exchangeRate: rate }));
                      } else {
                        setPaymentForm(prev => ({ ...prev, amount: '', currencyCode: bookingCurrency, exchangeRate: rate }));
                      }
                    };

                    const isFull = paymentTab === 'FULL';

                    return (
                      <form onSubmit={(e) => handleSavePayment(e, paymentTab, remainingBal)} className="space-y-3 text-xs">
                        {/* Tab Toggle */}
                        <div className="flex rounded-lg overflow-hidden border border-slate-200 text-[11px] font-bold">
                          <button
                            type="button"
                            onClick={() => handleTabChange('ADVANCE')}
                            className={`flex-1 py-2 transition ${
                              !isFull
                                ? 'bg-emerald-600 text-white'
                                : 'bg-white text-slate-500 hover:bg-slate-50'
                            }`}
                          >
                            Advance Payment
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTabChange('FULL')}
                            className={`flex-1 py-2 transition border-l border-slate-200 ${
                              isFull
                                ? 'bg-blue-600 text-white'
                                : 'bg-white text-slate-500 hover:bg-slate-50'
                            }`}
                          >
                            Full Payment
                            {remainingBal > 0 && (
                              <span className={`ml-1.5 text-[9px] px-1.5 py-0.5 rounded-full ${
                                isFull ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-600'
                              }`}>
                                {remainingBal.toLocaleString('en-US', { minimumFractionDigits: 2 })} {bookingCurrency}
                              </span>
                            )}
                          </button>
                        </div>

                        {/* Form Fields */}
                        <div className={`border rounded-xl p-3.5 space-y-3 ${
                          isFull ? 'border-blue-100 bg-blue-50/30' : 'border-slate-100 bg-slate-50/20'
                        }`}>
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Currency</label>
                              <select
                                value={paymentForm.currencyCode || bookingCurrency}
                                onChange={handlePaymentCurrencyChange}
                                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-medium text-slate-700 focus:outline-none disabled:bg-slate-100 disabled:text-slate-400"
                              >
                                <option value="EUR">EUR</option>
                                <option value="USD">USD</option>
                                <option value="LKR">LKR</option>
                                <option value="AUD">AUD</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                Amount {isFull && <span className="text-blue-500 normal-case font-normal">(editable)</span>}
                              </label>
                              <input
                                type="number"
                                step="any"
                                required
                                placeholder="0.00"
                                value={paymentForm.amount}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  const amt = parseFloat(val) || 0;
                                  const autoFee = paymentForm.paymentMethod === 'Card' ? (amt > 0 ? (amt * 0.03).toFixed(2) : '') : paymentForm.cardFee;
                                  setPaymentForm({ ...paymentForm, amount: val, cardFee: autoFee });
                                }}
                                onWheel={(e) => e.currentTarget.blur()}
                                className="w-full border border-slate-200 rounded-lg px-2 py-1.5 font-bold font-mono focus:outline-none bg-white text-slate-700"
                              />
                            </div>
                            {(paymentForm.currencyCode !== 'LKR' || bookingCurrency !== 'LKR') && (
                              <>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Exchange Rate</label>
                                  <input
                                    type="number"
                                    step="any"
                                    required
                                    value={paymentForm.exchangeRate}
                                    onChange={(e) => setPaymentForm({ ...paymentForm, exchangeRate: e.target.value })}
                                    onWheel={(e) => e.currentTarget.blur()}
                                    className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-medium text-slate-700 focus:outline-none font-mono font-bold"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                    {paymentForm.currencyCode === 'LKR' ? `Equivalent (${bookingCurrency})` : 'Converted (LKR)'}
                                    {parseFloat(paymentForm.otherCharges) > 0 && <span className="text-amber-600 font-normal normal-case font-mono text-[9px]"> (Net of charges)</span>}
                                  </label>
                                  <div className="w-full bg-slate-100 border border-slate-200 rounded-lg px-2 py-1.5 font-bold text-slate-700 font-mono">
                                    {paymentForm.currencyCode === 'LKR'
                                      ? `${(Math.max(0, (parseFloat(paymentForm.amount) || 0) - (parseFloat(paymentForm.otherCharges) || 0)) / (parseFloat(paymentForm.exchangeRate) || 1)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${bookingCurrency}`
                                      : `${(Math.max(0, (parseFloat(paymentForm.amount) || 0) - (parseFloat(paymentForm.otherCharges) || 0)) * (parseFloat(paymentForm.exchangeRate) || 0)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} LKR`
                                    }
                                  </div>
                                </div>
                              </>
                            )}
                            <SplitPaymentSection
                              isSplitMode={isSplitPayment}
                              setIsSplitMode={setIsSplitPayment}
                              splits={splitRows}
                              setSplits={setSplitRows}
                              currencyCode={paymentForm.currencyCode || 'USD'}
                              totalDue={parseFloat(paymentForm.amount) || 0}
                              bookingCurrency={paymentForm.currencyCode || 'USD'}
                              exchangeRate={paymentForm.exchangeRate}
                            />

                            {!isSplitPayment && (
                              <div>
                                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Payment Method</label>
                                <select
                                  value={paymentForm.paymentMethod}
                                  onChange={(e) => {
                                    const method = e.target.value;
                                    const amt = parseFloat(paymentForm.amount) || 0;
                                    const fee = method === 'Card' ? (amt > 0 ? (amt * 0.03).toFixed(2) : '') : '';
                                    setPaymentForm({ ...paymentForm, paymentMethod: method, cardFee: fee });
                                  }}
                                  className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-medium text-slate-700 focus:outline-none"
                                >
                                  <option value="Cash">Cash</option>
                                  <option value="Card">Card</option>
                                  <option value="Bank Transfer">Bank Transfer</option>
                                  <option value="Other">Other</option>
                                </select>
                              </div>
                            )}
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Payment Date</label>
                              <input
                                type="date"
                                required
                                value={paymentForm.paymentDate}
                                onChange={(e) => setPaymentForm({ ...paymentForm, paymentDate: e.target.value })}
                                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-medium text-slate-700 focus:outline-none"
                              />
                            </div>
                            {paymentForm.paymentMethod === 'Card' && (() => {
                              const payCurr = paymentForm.currencyCode || bookingCurrency || 'EUR';
                              const rawAmt = parseFloat(paymentForm.amount) || 0;
                              const calc3Pct = (rawAmt * 0.03).toFixed(2);
                              return (
                                <div className="col-span-2 space-y-1">
                                  <div className="flex justify-between items-center">
                                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                      Card Charges ({payCurr})
                                    </label>
                                    <div className="flex gap-1.5 items-center">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setPaymentForm(prev => ({ ...prev, cardFee: calc3Pct }));
                                        }}
                                        className="text-[10px] font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded transition cursor-pointer"
                                      >
                                        + Auto 3% ({calc3Pct} {payCurr})
                                      </button>
                                      {paymentForm.cardFee && (
                                        <button
                                          type="button"
                                          onClick={() => setPaymentForm(prev => ({ ...prev, cardFee: '' }))}
                                          className="text-[10px] text-slate-400 hover:text-rose-500 px-1 py-0.5 rounded transition"
                                        >
                                          Clear
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <div className="relative">
                                    <input
                                      type="number"
                                      step="any"
                                      placeholder="0.00 (Optional - enter only if charging guest)"
                                      value={paymentForm.cardFee}
                                      onChange={(e) => setPaymentForm({ ...paymentForm, cardFee: e.target.value })}
                                      onWheel={(e) => e.currentTarget.blur()}
                                      className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-bold font-mono focus:outline-none text-slate-700 pr-14"
                                    />
                                    <span className="absolute right-3 top-2 text-[10px] font-bold text-slate-400">{payCurr}</span>
                                  </div>
                                </div>
                              );
                            })()}
                            <div className="col-span-2">
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Remarks</label>
                              <input
                                type="text"
                                placeholder={isFull ? 'e.g. Full balance settled at checkout' : 'e.g. Paid in USD cash'}
                                value={paymentForm.remarks}
                                onChange={(e) => setPaymentForm({ ...paymentForm, remarks: e.target.value })}
                                className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1.5 font-medium text-slate-700 focus:outline-none"
                              />
                            </div>
                            <div className="col-span-2 mt-1">
                              <label className="block text-[10px] font-bold text-amber-700 uppercase tracking-wider mb-1 flex items-center gap-1">
                                <span>OTHER CHARGES / DEDUCTIONS</span>
                                <span className="text-[9px] font-normal text-slate-400 normal-case">(OTA / Web commission, booking fees, deductions, etc.)</span>
                              </label>
                              <div className="relative">
                                <input
                                  type="number"
                                  step="any"
                                  placeholder="0.00"
                                  value={paymentForm.otherCharges || ''}
                                  onChange={(e) => setPaymentForm({ ...paymentForm, otherCharges: e.target.value })}
                                  onWheel={(e) => e.currentTarget.blur()}
                                  className="w-full bg-amber-50/20 border border-amber-300 focus:border-amber-500 rounded-lg px-3 py-2 font-bold font-mono text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500 pr-14 text-xs"
                                />
                                <span className="absolute right-3 top-2.5 text-[10px] font-bold text-slate-500">
                                  {paymentForm.currencyCode || bookingCurrency}
                                </span>
                              </div>
                              {parseFloat(paymentForm.otherCharges) > 0 && (() => {
                                const payCurr = paymentForm.currencyCode || bookingCurrency || 'EUR';
                                const grossAmt = parseFloat(paymentForm.amount) || 0;
                                const othAmt = parseFloat(paymentForm.otherCharges) || 0;
                                const netAmt = Math.max(0, grossAmt - othAmt);
                                const exRate = parseFloat(paymentForm.exchangeRate) || 1;
                                const netLkr = payCurr === 'LKR' ? netAmt : netAmt * exRate;
                                return (
                                  <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded-lg text-[10px] space-y-1">
                                    <div className="flex justify-between font-medium text-amber-800">
                                      <span>Gross Amount:</span>
                                      <span className="font-mono">{grossAmt.toFixed(2)} {payCurr}</span>
                                    </div>
                                    <div className="flex justify-between font-medium text-amber-700">
                                      <span>Other Charges (Deduction):</span>
                                      <span className="font-mono">-{othAmt.toFixed(2)} {payCurr}</span>
                                    </div>
                                    <div className="flex justify-between font-black text-amber-900 border-t border-amber-200/80 pt-1">
                                      <span>Net Settled Amount:</span>
                                      <span className="font-mono font-extrabold">{netAmt.toFixed(2)} {payCurr} {payCurr !== 'LKR' && `(LKR ${netLkr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`}</span>
                                    </div>
                                  </div>
                                );
                              })()}
                            </div>
                          </div>
                          <button
                            type="submit"
                            disabled={savingPayment}
                            className={`w-full text-white font-bold py-2.5 rounded-lg transition flex items-center justify-center gap-1.5 ${
                              isFull
                                ? 'bg-blue-600 hover:bg-blue-700'
                                : 'bg-emerald-700 hover:bg-emerald-800'
                            }`}
                          >
                            {savingPayment ? <Loader className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                            {isFull ? 'Save Full Payment & Mark as Paid' : 'Save Advance Payment'}
                          </button>
                        </div>
                      </form>
                    );
                  })()}

                  {/* Bank Slip Upload & Official Account Details */}
                  {(() => {
                    const bKey = getSlipStorageKey(associatedBooking, selectedReg);
                    const bookingSlips = allBankSlips[bKey] || [];
                    const bCurr = getBookingCurrency(associatedBooking, selectedReg, bookingForm);
                    const activeBank = BANK_ACCOUNTS[bankSlipForm.bankKey] || BANK_ACCOUNTS[getBankKeyForCurrency(bCurr)] || BANK_ACCOUNTS.USD_PB;

                    return (
                      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3.5 mt-4">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                          <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                            <Upload className="h-4 w-4 text-emerald-600" />
                            BANK PAYMENT SLIP & RECEIPT UPLOAD
                          </h4>
                          <span className="text-[9px] bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-full border border-emerald-200 uppercase">
                            Bank Transfer
                          </span>
                        </div>

                        {/* Prominently displayed Bank Account Details for this Booking Currency */}
                        <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-xl p-3 text-xs space-y-1.5">
                          <div className="flex items-center justify-between border-b border-emerald-200/60 pb-1.5">
                            <span className="text-[10px] font-black text-emerald-900 uppercase tracking-wider">
                              Official Bank Account ({activeBank.currency})
                            </span>
                            <span className="text-[9px] bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded font-extrabold">
                              {activeBank.currency} Account
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-700 pt-0.5">
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase font-bold">Bank Name</span>
                              <span className="font-bold text-slate-900">{activeBank.bankName}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[9px] uppercase font-bold">Branch</span>
                              <span className="font-bold text-slate-900">{activeBank.branch}</span>
                            </div>
                            <div className="col-span-2">
                              <span className="text-slate-400 block text-[9px] uppercase font-bold">Account Holder</span>
                              <span className="font-bold text-slate-900">{activeBank.accountHolder}</span>
                            </div>
                            <div className="col-span-2 flex items-center justify-between bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5 mt-0.5">
                              <div>
                                <span className="text-slate-400 block text-[8px] uppercase font-bold">Account Number</span>
                                <span className="font-mono font-extrabold text-emerald-800 text-xs tracking-wider">{activeBank.accountNumber}</span>
                              </div>
                              {activeBank.swiftCode && (
                                <div className="text-right">
                                  <span className="text-slate-400 block text-[8px] uppercase font-bold">Swift Code</span>
                                  <span className="font-mono font-bold text-slate-700 text-xs">{activeBank.swiftCode}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <form onSubmit={(e) => handleSaveBankSlip(e, bKey, associatedBooking, selectedReg)} className="space-y-2.5 text-xs">

                          {/* Bank Account Selection Dropdown */}
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                              Select Account
                            </label>
                            <select
                              value={bankSlipForm.bankKey}
                              onChange={(e) => setBankSlipForm({ ...bankSlipForm, bankKey: e.target.value })}
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-bold text-slate-800 text-xs focus:outline-none focus:border-emerald-500 cursor-pointer"
                            >
                              <option value="EUR_SB">EUR (€) - Sampath Bank (Acc: 521630000114)</option>
                              <option value="USD_PB">USD ($) - People's Bank (Acc: 288402130016448)</option>
                              <option value="AUD_SB">AUD ($) - Sampath Bank (Acc: 521630000092)</option>
                              <option value="LKR_PB_COMPANY">LKR 1 - Serene Villa (pvt)LTD (People's Bank - Acc: 288100190017275)</option>
                              <option value="LKR_SB">LKR 2 - Sampath Bank (Acc: 521630000106)</option>
                              <option value="LKR_PB_PERSONAL">LKR 3 - D.W.C Prasad (People's Bank - Acc: 288100186167023)</option>
                            </select>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            {/* Payment Category */}
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                Payment Type
                              </label>
                              <select
                                value={bankSlipForm.paymentType}
                                onChange={(e) => setBankSlipForm({ ...bankSlipForm, paymentType: e.target.value })}
                                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 font-semibold text-slate-700 focus:outline-none text-xs cursor-pointer"
                              >
                                <option value="Advance Payment">Advance Payment</option>
                                <option value="Full Payment">Full Payment</option>
                                <option value="Other / Balance">Other / Balance</option>
                              </select>
                            </div>

                            {/* Paid Date */}
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                                Paid Date *
                              </label>
                              <input
                                type="date"
                                required
                                value={bankSlipForm.paidDate}
                                onChange={(e) => setBankSlipForm({ ...bankSlipForm, paidDate: e.target.value })}
                                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 font-semibold text-slate-700 focus:outline-none text-xs"
                              />
                            </div>
                          </div>

                          {/* Upload Slip File */}
                          <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                              Upload Payment Slip / Receipt (Image / PDF) *
                            </label>
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const reader = new FileReader();
                                  reader.onloadend = () => {
                                    setBankSlipForm(prev => ({
                                      ...prev,
                                      slipUrl: reader.result,
                                      fileName: file.name
                                    }));
                                  };
                                  reader.readAsDataURL(file);
                                }
                              }}
                              className="w-full text-[10px] file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[10px] file:font-semibold file:bg-emerald-100 file:text-emerald-800 hover:file:bg-emerald-200 cursor-pointer"
                            />
                            {bankSlipForm.fileName && (
                              <div className="text-[10px] text-emerald-700 font-bold mt-1">
                                ✓ File loaded: {bankSlipForm.fileName}
                              </div>
                            )}
                          </div>

                          {/* Save Bank Slip Button */}
                          <button
                            type="submit"
                            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm text-xs mt-1"
                          >
                            <Upload size={13} />
                            Save & Attach Bank Slip
                          </button>
                        </form>

                        {/* List of Uploaded Slips for this reservation */}
                        {bookingSlips.length > 0 && (
                          <div className="pt-2 border-t border-slate-100 space-y-2">
                            <h5 className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                              Uploaded Bank Slips ({bookingSlips.length})
                            </h5>
                            <div className="space-y-2">
                              {bookingSlips.map((slip) => {
                                const bd = BANK_ACCOUNTS[slip.bankKey] || BANK_ACCOUNTS.USD_PB;
                                return (
                                  <div key={slip.id} className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 flex items-center justify-between text-xs">
                                    <div className="space-y-0.5">
                                      <div className="font-bold text-slate-800 flex items-center gap-1.5">
                                        <span className="bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded text-[9px] font-extrabold">{slip.paymentType}</span>
                                        <span>{bd.bankName}</span>
                                      </div>
                                      <div className="text-[10px] text-slate-500 font-medium">
                                        Acc: <span className="font-mono font-bold text-slate-700">{bd.accountNumber}</span> | Paid: {slip.paidDate}
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedSlipPreview(slip)}
                                        className="bg-blue-50 hover:bg-blue-100 text-blue-700 px-2 py-1 rounded-md font-bold text-[10px] transition cursor-pointer flex items-center gap-1"
                                      >
                                        <Eye size={11} /> View
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteBankSlip(bKey, slip.id)}
                                        className="bg-rose-50 hover:bg-rose-100 text-rose-600 p-1 rounded-md transition cursor-pointer"
                                      >
                                        <Trash2 size={11} />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                </div>
              ) : (
                <div className="bg-amber-50/50 border border-amber-100/50 rounded-xl p-3.5 text-xs text-amber-700 font-semibold text-center mt-4">
                  Please save the room allocation details first to record advance payments.
                </div>
              )}

            </div>
          ) : (
            <div className="text-center py-12 text-slate-400 space-y-2">
              <User className="h-10 w-10 text-slate-300 mx-auto" />
              <p className="font-bold text-xs">No Guest Selected</p>
              <p className="text-[10px] text-slate-450 max-w-[180px] mx-auto leading-relaxed">
                Click on any guest registration in the list to view files, check-in info, and complete room allocations.
              </p>
            </div>
          )}
        </div>

      </div>

      {/* QR Code Modal Flyer */}
      {showQr && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-100 w-full max-w-lg rounded-2xl p-8 space-y-6 text-center shadow-xl relative">
            <button
              onClick={() => setShowQr(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition no-print cursor-pointer"
            >
              <X size={20} />
            </button>

            <div>
              <h3 className="text-base font-extrabold text-slate-900">Serene Villa Check-In QR</h3>
              <p className="text-xs text-slate-500 font-medium mt-1">Scan this QR code to fill the Guest Registration Form</p>
            </div>
            
            <div className="flex justify-center p-4 bg-emerald-50/20 border border-emerald-100/40 rounded-2xl max-w-[270px] mx-auto">
              <img 
                src={qrImageSrc} 
                alt="Registration QR Code" 
                className="w-full h-auto object-contain rounded"
              />
            </div>

            <div className="space-y-3 no-print">
              <label className="block text-xs font-bold text-slate-700 text-left">
                Configuration Host/IP:
              </label>
              <input
                type="text"
                value={customHost}
                onChange={(e) => setCustomHost(e.target.value)}
                placeholder="e.g. 192.168.8.127"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {(customHost === 'localhost' || customHost === '127.0.0.1') && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-[10px] text-amber-800 text-left font-medium">
                  ⚠️ <strong>Warning:</strong> "localhost" is only accessible from this computer. To allow mobile devices to scan and connect, please enter your computer's local network IP (e.g. 192.168.8.127).
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-[10px] text-slate-450 break-all bg-slate-50 p-2 rounded-lg font-mono select-all">
                {qrUrl}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs no-print">
              <button 
                onClick={handleDownloadQr}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm hover:shadow"
              >
                <FileDown size={14} /> Download QR
              </button>
              <button 
                onClick={handleShareQr}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm hover:shadow"
              >
                <Share2 size={14} /> Share Link
              </button>
              <button 
                onClick={() => window.print()}
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm hover:shadow"
              >
                <Printer size={14} /> Print Flyer
              </button>
            </div>

            <div className="no-print pt-1">
              <button 
                onClick={() => setShowQr(false)}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold transition cursor-pointer text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Select a Room Modal */}
      {showRoomSelector && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-100 w-full max-w-4xl rounded-2xl shadow-xl flex flex-col max-h-[90vh]">
            <div className="p-4 bg-emerald-600 text-white rounded-t-2xl flex items-center justify-between select-none">
              <h3 className="text-base font-extrabold">Select a Room</h3>
              <button 
                type="button" 
                onClick={() => setShowRoomSelector(false)} 
                className="text-white hover:text-slate-100 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 bg-slate-50/50">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {rooms.map((room) => {
                  const isAvailable = room.status === 'Available';
                  return (
                    <div 
                      key={room.id} 
                      className={`bg-white border rounded-xl overflow-hidden shadow-sm transition flex flex-col justify-between ${
                        isAvailable ? 'border-slate-200' : 'border-slate-100 opacity-75'
                      }`}
                    >
                      <div>
                        <div className="aspect-[16/10] overflow-hidden relative bg-slate-100">
                          <img 
                            src={room.image || deluxeRoomImg} 
                            alt={room.roomType}
                            className="w-full h-full object-cover"
                          />
                          <span className={`absolute top-2 left-2 text-[9px] font-bold px-2 py-0.5 rounded-md shadow-sm ${
                            room.status === 'Available' ? 'bg-emerald-500 text-white' : 
                            room.status === 'Occupied' ? 'bg-red-500 text-white' : 'bg-amber-500 text-white'
                          }`}>
                            {room.status}
                          </span>
                        </div>
                        <div className="p-3.5 space-y-2">
                          <div>
                            <h4 className="text-xs font-bold text-slate-800">
                              {room.roomType} - Room No. {room.roomNumber}
                            </h4>
                            <p className="text-[10px] text-slate-400 mt-0.5 leading-normal">
                              Enjoy comfortable boutique stays equipped with top amenities at Hiriketiya.
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1 pt-1">
                            {room.facilities && room.facilities.slice(0, 4).map((fac, idx) => (
                              <span 
                                key={idx} 
                                className="text-[8px] bg-slate-100 text-slate-500 font-semibold px-1.5 py-0.5 rounded"
                              >
                                {fac}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="p-3 pt-0 flex gap-2">
                        <button
                          type="button"
                          disabled={!isAvailable}
                          onClick={() => {
                            let mappedType = room.roomType;
                            if (mappedType.toLowerCase().includes('deluxe')) mappedType = 'Deluxe Room';
                            else if (mappedType.toLowerCase().includes('suite')) mappedType = 'Suite Room';
                            else if (mappedType.toLowerCase().includes('standard')) mappedType = 'Standard Room';
                            else if (mappedType.toLowerCase().includes('budget')) mappedType = 'Budget Room';

                            setBookingForm({
                              ...bookingForm,
                              roomType: mappedType,
                              room: room.roomNumber
                            });
                            setShowRoomSelector(false);
                          }}
                          className={`w-full py-1.5 rounded-lg font-bold text-center text-xs transition cursor-pointer ${
                            isAvailable 
                              ? 'bg-emerald-650 hover:bg-emerald-700 text-white' 
                              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {isAvailable ? 'Select' : room.status}
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Receipt Modal */}
      {showReceiptModal && receiptData && selectedPaymentForReceipt && (() => {
        // Look up by bookingId first, or by guest registration's base booking
        const associatedBooking = bookings.find(b => b.id === selectedPaymentForReceipt.bookingId) 
          || bookings.find(b => b.guestRegistrationId === selectedReg?.id && (!b.bookingNumber || !b.bookingNumber.includes('/')))
          || getBookingForReg(selectedReg?.id);

        if (!associatedBooking && !selectedReg) return null;
        
        const remMatch = (selectedPaymentForReceipt.remarks || '').toUpperCase();
        const bTot = parseFloat(associatedBooking?.totalAmount || selectedReg?.totalAmount || 0);
        const pAmt = parseFloat(selectedPaymentForReceipt.amount || selectedPaymentForReceipt.amountInCurrency || 0);
        const isActuallyFinal = (() => {
          if (remMatch.includes('ADVANCE') || remMatch.includes('ADANVE')) return false;
          if (selectedPaymentForReceipt.paymentType === 'ADVANCE' || selectedPaymentForReceipt.isAdvancePayment) return false;
          if (bTot > 0 && pAmt < (bTot - 0.05)) {
            const allP = advancePayments || [selectedPaymentForReceipt];
            const sumP = allP.reduce((acc, curr) => acc + parseFloat(curr.amount || curr.amountInCurrency || 0), 0);
            if (sumP < (bTot - 0.05)) return false;
          }
          return selectedPaymentForReceipt.paymentType === 'FINAL' || !selectedPaymentForReceipt.isAdvancePayment;
        })();

        const isFinalPayment = isActuallyFinal;
        const isDiscountAdjusted = selectedPaymentForReceipt.paymentType === 'DISCOUNT_ADJUSTED';
        const isOriginalBill = selectedPaymentForReceipt.paymentType === 'ORIGINAL_BILL';
        const isConsolidatedBill = isFinalPayment || isDiscountAdjusted || isOriginalBill;

        const cardFeeMatch = selectedPaymentForReceipt.remarks?.match(/\[(?:Bank )?Charges: ([\d.]+)\]/);
        const cardFeeVal = cardFeeMatch ? parseFloat(cardFeeMatch[1]) : 0;
        const otherMatch = selectedPaymentForReceipt.remarks?.match(/\[Other Charges: ([\d.]+)\]/);
        const otherVal = otherMatch ? parseFloat(otherMatch[1]) : 0;
        const isExtraNight = associatedBooking?.bookingNumber?.includes('/1N');
        const isExtraPerson = associatedBooking?.bookingNumber?.includes('/1P');
        const isDiscount = associatedBooking?.bookingNumber?.includes('/DISC');

        let receiptTitle = isDiscountAdjusted
          ? 'Discount Adjusted Invoice'
          : isOriginalBill
            ? 'Original Reservation Invoice'
            : isFinalPayment 
              ? 'Final Payment Receipt' 
              : isExtraNight 
                ? 'Extra Night Receipt' 
                : isExtraPerson 
                  ? 'One Person Receipt' 
                  : isDiscount 
                    ? 'Discount Receipt' 
                    : 'Advance Payment Receipt';

        const handleWhatsAppShare = () => {
          const bCurr = getBookingCurrency(associatedBooking, selectedReg, bookingForm);
          const exRate = parseFloat(selectedPaymentForReceipt.exchangeRate) || parseFloat(associatedBooking?.exchangeRate) || 1;
          const totalBookingAmountLkr = bCurr === 'LKR' ? (associatedBooking?.totalAmount || 0) : ((associatedBooking?.totalAmount || 0) * exRate);
          
          const paymentsUpToThis = getVisiblePayments(advancePayments)
            .filter(p => p.id <= selectedPaymentForReceipt.id);
          const totalPaidUpToThis = paymentsUpToThis.reduce((sum, p) => sum + (p.convertedAmountLkr || p.amountLkr || 0), 0);
          const remainingBalLkr = isFinalPayment ? 0 : Math.max(0, totalBookingAmountLkr - totalPaidUpToThis);
          const remainingBalInBookingCurr = isFinalPayment ? 0 : (bCurr === 'LKR' ? remainingBalLkr : (remainingBalLkr / exRate));

          const currencyCode = selectedPaymentForReceipt.currencyCode || selectedPaymentForReceipt.currency || bCurr;
          const isLkr = currencyCode === 'LKR';
          const paidAmtLkr = selectedPaymentForReceipt.convertedAmountLkr || selectedPaymentForReceipt.amountLkr || 0;
          const paidAmtOrig = selectedPaymentForReceipt.amount || selectedPaymentForReceipt.amountInCurrency || paidAmtLkr;

          const amountPaidStr = isLkr
            ? `LKR ${paidAmtLkr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            : `${currencyCode} ${(parseFloat(paidAmtOrig) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (LKR ${paidAmtLkr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`;

          const balanceStr = isFinalPayment
            ? (bCurr === 'LKR' ? 'LKR 0.00 (Fully Settled)' : `${bCurr} 0.00 (LKR 0.00) (Fully Settled)`)
            : (bCurr === 'LKR'
              ? `LKR ${remainingBalLkr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : `${bCurr} ${remainingBalInBookingCurr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (LKR ${remainingBalLkr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`);

          const formatPrettyDate = (dStr) => {
            if (!dStr) return '';
            const d = new Date(dStr);
            if (isNaN(d.getTime())) return dStr;
            const day = String(d.getDate()).padStart(2, '0');
            const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            return `${day} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;
          };

          const rawCheckIn = isExtraNight && associatedBooking?.checkInDate ? associatedBooking.checkInDate : (selectedReg?.checkInDate || associatedBooking?.checkInDate || '');
          const rawCheckOut = isExtraNight && associatedBooking?.checkOutDate ? associatedBooking.checkOutDate : (selectedReg?.checkOutDate || associatedBooking?.checkOutDate || '');
          const checkInOutFormatted = `${formatPrettyDate(rawCheckIn)} – ${formatPrettyDate(rawCheckOut)}`;
          const nightsCount = isExtraNight ? (associatedBooking?.numberOfNights || 1) : (selectedReg?.numberOfNights || selectedReg?.nights || associatedBooking?.numberOfNights || 1);
          const shareCheckIn = rawCheckIn.replace(/-/g, '.');
          const shareCheckOut = rawCheckOut.replace(/-/g, '.');

          const paymentMethodDisplay = (() => {
            const sId = selectedPaymentForReceipt?.splitGroupId;
            const rNum = selectedPaymentForReceipt?.receiptNumber;
            if (sId && rNum && Array.isArray(advancePayments)) {
              const siblings = advancePayments.filter(p => p.splitGroupId === sId && p.receiptNumber === rNum);
              if (siblings.length > 1) {
                return siblings.map(p => `${p.paymentMethod} (${Number(p.amountInCurrency || p.amount || 0).toFixed(2)})`).join(' + ');
              }
            }
            return selectedPaymentForReceipt.paymentMethod;
          })();

          let text = '';
          if (isFinalPayment) {
            text = `🌴 SERENE VILLA – FINAL PAYMENT RECEIPT 🌴\n\nDear, Mr./Mrs., ${selectedReg?.guestName || 'Guest'}\n\nThank you for your payment! 😊\nPlease find your official payment receipt below:\n\n📄 Receipt No: ${receiptData.receiptNumber}\n🔖 Booking Ref: ${associatedBooking?.bookingNumber || selectedReg?.bookingNumber}\n🗓 Check-in & Check-out: ${checkInOutFormatted}\n🌙 Stay: ${nightsCount} ${nightsCount === 1 ? 'Night' : 'Nights'}\n\n💳 Payment Method: ${paymentMethodDisplay}\n💵 Amount Paid: ${amountPaidStr}\n💰 Remaining Balance: ${balanceStr}\n\nWe look forward to welcoming you to Serene Villa (Pvt) Ltd - Hiriketiya! 🌴😊\n\nBest regards,\nReservation Department\nSerene Villa (Pvt) Ltd - Hiriketiya`;
          } else {
            text = `🌴 *SERENE VILLA - ${receiptTitle.toUpperCase()}* 🌴\n\nDear Mr./Mrs. *${selectedReg?.guestName || 'Guest'}*,\n\nThank you for your payment! Here is your official payment receipt:\n\n📄 *Receipt No:* ${receiptData.receiptNumber}\n🔖 *Booking Ref:* ${associatedBooking?.bookingNumber || selectedReg?.bookingNumber}\n🗓 *Check-in - Check-out:* ${shareCheckIn} to ${shareCheckOut}\n🌙 *Stay:* ${nightsCount} ${nightsCount === 1 ? 'Night' : 'Nights'}${isExtraNight ? ' - Extra Night' : ''}\n\n💳 *Payment Method:* ${paymentMethodDisplay}\n💵 *Amount Paid:* ${amountPaidStr}\n💰 *Remaining Balance:* ${balanceStr}\n\nWe look forward to welcoming you to Serene Villa! 😊\n\nBest regards,\n*Reservation Department*\nSerene Villa (Pvt) Ltd - Hiriketiya`;
          }

          let rawPhone = selectedReg?.whatsappNumber || selectedReg?.whatsAppNumber || selectedReg?.mobileNumber || selectedReg?.phone || associatedBooking?.contactNumber || associatedBooking?.phone || '';
          const cleanedPhone = rawPhone.replace(/\D/g, '');
          let formattedPhone = cleanedPhone;
          if (formattedPhone.startsWith('0')) {
            formattedPhone = '94' + formattedPhone.substring(1);
          }

          const url = formattedPhone 
            ? `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodeURIComponent(text)}`
            : `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
          window.open(url, '_blank');
        };

        const handlePrintReceipt = () => {
          printReceiptOnly();
        };

        const handleDownloadPDF = async () => {
          const element = document.getElementById('printable-receipt-modal');
          if (!element) return;

          const actionBtns = element.querySelector('.no-print-action-bar');
          const closeBtn = element.querySelector('.no-print-close-btn');

          if (actionBtns) actionBtns.style.display = 'none';
          if (closeBtn) closeBtn.style.display = 'none';

          try {
            const dataUrl = await toPng(element, {
              cacheBust: true,
              pixelRatio: 2,
              backgroundColor: '#ffffff',
              width: element.offsetWidth,
              height: element.offsetHeight,
              style: {
                margin: '0',
                transform: 'none'
              }
            });

            const jsPDF = window.jspdf ? window.jspdf.jsPDF : null;
            if (jsPDF) {
              const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'pt',
                format: 'a4'
              });

              const pdfWidth = pdf.internal.pageSize.getWidth();
              const margin = 20;
              const imgWidth = pdfWidth - (margin * 2);
              const imgHeight = (element.offsetHeight * imgWidth) / element.offsetWidth;
              const xPos = margin;
              const yPos = margin;

              pdf.addImage(dataUrl, 'PNG', xPos, yPos, imgWidth, imgHeight);
              pdf.save(`Receipt_${receiptData.receiptNumber || 'Invoice'}.pdf`);
            } else {
              const link = document.createElement('a');
              link.download = `Receipt_${receiptData.receiptNumber || 'Invoice'}.png`;
              link.href = dataUrl;
              link.click();
            }
          } catch (err) {
            console.error('PDF Download error:', err);
            alert('Failed to download PDF: ' + (err ? (err.message || err.toString()) : 'Unknown error'));
          } finally {
            if (actionBtns) actionBtns.style.display = '';
            if (closeBtn) closeBtn.style.display = '';
          }
        };

        // Fetch all related bookings for this guest registration (including base, /1N, /1P, /DISC sub-bookings)
        const baseBNum = associatedBooking?.bookingNumber || selectedReg?.bookingNumber;
        const siblingBookings = (selectedReg?.id != null)
          ? bookings.filter(b => {
              if (b.guestRegistrationId === selectedReg.id) return true;
              if (baseBNum && b.bookingNumber && (b.bookingNumber.startsWith(baseBNum + '/') || b.bookingNumber === baseBNum)) return true;
              return false;
            })
          : [];
        
        // Find base booking item and extra charges
        const baseBookingItem = siblingBookings.find(b => !b.bookingNumber || !b.bookingNumber.includes('/')) || associatedBooking;
        const discBookings = siblingBookings.filter(b => b.bookingNumber && b.bookingNumber.includes('/DISC'));
        const extraItems = siblingBookings.filter(b => b.bookingNumber && b.bookingNumber.includes('/') && !b.bookingNumber.includes('/DISC'));

        const nightsVal = isFinalPayment 
          ? (selectedReg?.numberOfNights || selectedReg?.nights || associatedBooking?.numberOfNights || 1)
          : (associatedBooking?.numberOfNights || associatedBooking?.nights || selectedReg?.numberOfNights || 1);

        const isForeignGuest = (selectedReg?.country && selectedReg.country.toLowerCase() !== 'sri lanka') || (selectedReg?.nationality && selectedReg.nationality.toLowerCase() !== 'sri lankan');

        // Robust currency detection matching the payment card
        const bCurrRender = getBookingCurrency(associatedBooking || baseBookingItem, selectedReg, bookingForm);

        const exRateRender = parseFloat(selectedPaymentForReceipt.exchangeRate) || parseFloat(associatedBooking?.exchangeRate) || parseFloat(bookingForm?.exchangeRate) || 1;
        const paymentsUpToThis = getVisiblePayments(advancePayments).filter(p => p.id <= selectedPaymentForReceipt.id);
        const totalPaidUpToThis = paymentsUpToThis.reduce((sum, p) => sum + (p.convertedAmountLkr || p.amountLkr || 0), 0);
        
        const dispCurr = forceReceiptLkr ? 'LKR' : bCurrRender;
        const convFactor = (forceReceiptLkr && bCurrRender !== 'LKR') ? exRateRender : 1;

        // Top itemized table target bookings:
        let targetBookings = [];
        if (isExtraNight || isExtraPerson) {
          // For Extra Night or Extra Person sub-bills, target strictly the sub-booking!
          targetBookings = [associatedBooking];
        } else {
          // For Final Invoices, Discount Adjusted Invoices, Original Bills, and standard Advance Receipts:
          // Keep extra nights and extra persons separate! Only target the base booking!
          targetBookings = [baseBookingItem || associatedBooking];
        }

        // If targetBookings is empty, create a virtual booking from selectedReg
        if (targetBookings.length === 0 && selectedReg) {
          targetBookings = [{
            roomNumber: selectedReg.roomNumber,
            roomType: selectedReg.roomType,
            roomPrices: selectedReg.roomPrices,
            totalAmount: selectedReg.totalAmount || bookingForm?.amount || 0,
            numberOfNights: selectedReg.numberOfNights || selectedReg.nights || 1
          }];
        }

        let itemizedRows = [];
        let roomChargesTotal = 0;

        // Robust split helper for room types and room numbers
        const parseList = (str) => {
          if (!str) return [];
          return String(str).split(',').map(s => s.trim()).filter(Boolean);
        };

        // If base booking has comma-separated room types or rooms, make sure we use selectedReg / associatedBooking lists
        const globalRoomsList = parseList(selectedReg?.roomNumber || associatedBooking?.roomNumber || '');
        const globalRoomTypesList = parseList(selectedReg?.roomType || associatedBooking?.roomType || '');
        let globalParsedPrices = null;
        if (selectedReg?.roomPrices || associatedBooking?.roomPrices) {
          try {
            const p = typeof (selectedReg?.roomPrices || associatedBooking?.roomPrices) === 'string'
              ? JSON.parse(selectedReg?.roomPrices || associatedBooking?.roomPrices)
              : (selectedReg?.roomPrices || associatedBooking?.roomPrices);
            if (Array.isArray(p) && p.length > 0) globalParsedPrices = p;
          } catch(e) {}
        }

        targetBookings.forEach((book) => {
          const isSubBooking = !!(book.bookingNumber && book.bookingNumber.includes('/'));
          
          let roomsList = parseList(book.roomNumber);
          let roomTypesList = parseList(book.roomType);
          
          let parsedRoomPrices = null;
          if (book.roomPrices) {
            try {
              const p = typeof book.roomPrices === 'string' ? JSON.parse(book.roomPrices) : book.roomPrices;
              if (Array.isArray(p) && p.length > 0) parsedRoomPrices = p;
            } catch(e) {}
          }

          // Fallback to global registration / booking lists for base booking
          if (!isSubBooking || book === baseBookingItem) {
            if (roomsList.length === 0) roomsList = globalRoomsList;
            if (roomTypesList.length === 0) roomTypesList = globalRoomTypesList;
            if (!parsedRoomPrices) parsedRoomPrices = globalParsedPrices;
          }

          const countRooms = Math.max(
            roomsList.length, 
            roomTypesList.length, 
            parsedRoomPrices ? parsedRoomPrices.length : 0, 
            1
          );
          
          let bookTotalAmount = Math.abs(parseFloat(book.totalAmount || book.amount || 0));
          if (bookTotalAmount === 0 && (!isSubBooking || book === baseBookingItem)) {
            bookTotalAmount = Math.abs(parseFloat(selectedReg?.totalAmount || bookingForm?.amount || associatedBooking?.totalAmount || 0));
          }

          // If individual room prices are available, compute bookTotalAmount from room prices sum
          if (parsedRoomPrices && parsedRoomPrices.length > 0) {
            const sumPrices = parsedRoomPrices.reduce((sum, item) => sum + (parseFloat(item.price) || 0), 0);
            if (sumPrices > 0) {
              bookTotalAmount = sumPrices;
            }
          }

          const bookDispTotal = bookTotalAmount * convFactor;
          const bookTotalCents = Math.round(bookDispTotal * 100);
          const nightsVal = book.numberOfNights || (isSubBooking ? 1 : (selectedReg?.numberOfNights || selectedReg?.nights || associatedBooking?.numberOfNights || 1));

          let suffixLabel = "";
          if (book.bookingNumber?.includes('/1N')) suffixLabel = " (Extra Night)";
          else if (book.bookingNumber?.includes('/1P')) suffixLabel = " (Extra Person)";

          for (let idx = 0; idx < countRooms; idx++) {
            let rowAmount = 0;
            let explicitRate = null;
            let explicitRoomNum = null;
            let explicitRoomType = null;

            const currentRoomNumFromList = roomsList[idx] || (roomsList.length === 1 && idx === 0 ? roomsList[0] : '');
            const cleanRoomNumFromList = currentRoomNumFromList ? String(currentRoomNumFromList).replace(/^Room\s*/i, '').trim() : '';

            // Exact room matching by room number if available, else by index
            let matchedPriceItem = null;
            if (parsedRoomPrices && parsedRoomPrices.length > 0) {
              if (cleanRoomNumFromList) {
                matchedPriceItem = parsedRoomPrices.find(p => {
                  const pNum = String(p.roomNumber || p.roomNum || '').replace(/^Room\s*/i, '').trim();
                  return pNum === cleanRoomNumFromList;
                });
              }
              if (!matchedPriceItem && parsedRoomPrices[idx]) {
                matchedPriceItem = parsedRoomPrices[idx];
              }
            }

            if (matchedPriceItem) {
              if (matchedPriceItem.price != null && !isNaN(matchedPriceItem.price)) {
                rowAmount = (parseFloat(matchedPriceItem.price) || 0) * convFactor;
              }
              if (matchedPriceItem.rate != null && !isNaN(matchedPriceItem.rate)) {
                explicitRate = (parseFloat(matchedPriceItem.rate) || 0) * convFactor;
              }
              if (matchedPriceItem.roomNumber || matchedPriceItem.roomNum) {
                explicitRoomNum = String(matchedPriceItem.roomNumber || matchedPriceItem.roomNum).replace(/^Room\s*/i, '').trim();
              }
              if (matchedPriceItem.roomType) {
                explicitRoomType = matchedPriceItem.roomType;
              }
            }

            if (rowAmount === 0 && !parsedRoomPrices) {
              const currentCentsSum = Math.round((bookTotalCents / countRooms) * (idx + 1));
              const prevCentsSum = Math.round((bookTotalCents / countRooms) * idx);
              const rowCents = currentCentsSum - prevCentsSum;
              rowAmount = rowCents / 100;
            }
            
            const rateAmount = explicitRate != null ? explicitRate : (rowAmount / (nightsVal || 1));
            const currentRoomType = explicitRoomType || roomTypesList[idx] || (roomTypesList.length === 1 ? roomTypesList[0] : (selectedReg?.roomType || associatedBooking?.roomType || 'Room'));
            const rNum = explicitRoomNum || cleanRoomNumFromList || '';

            let desc = rNum 
              ? `Night - ${currentRoomType} (Room ${rNum})${suffixLabel}`
              : `Night - ${currentRoomType}${suffixLabel}`;

            const amountVal = Math.floor(rowAmount);
            const amountCts = Math.round((rowAmount - amountVal) * 100).toString().padStart(2, '0');

            itemizedRows.push({
              roomNumber: rNum,
              description: desc,
              rate: rateAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
              amountVal: amountVal.toLocaleString(),
              amountCts: amountCts,
              rawAmount: rowAmount,
              isExtra: !!(book.bookingNumber && book.bookingNumber.includes('/'))
            });
            roomChargesTotal += rowAmount;
          }
        });

        const dispTotalAmount = roomChargesTotal;
        
        const fallbackRow = {
          description: `Night - ${associatedBooking?.roomType || 'Room'}`,
          rate: (dispTotalAmount / (selectedReg.numberOfNights || 1)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
          amountVal: Math.floor(dispTotalAmount).toLocaleString(),
          amountCts: Math.round((dispTotalAmount - Math.floor(dispTotalAmount)) * 100).toString().padStart(2, '0')
        };

        const bookingNoDisplay = associatedBooking?.bookingNumber || (selectedReg.passportNumber || '').replace(/^SV-?/i, '') || `D-${1000 + selectedReg.id}`;

        return (
          <div id="printable-receipt-modal-wrapper" className="no-print print:hidden fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-50 flex items-start justify-center p-4 md:py-8 overflow-y-auto">
            <div 
              id="printable-receipt-modal" 
              className="bg-white text-slate-900 p-5 md:p-6 mx-auto w-full max-w-xl shadow-2xl border border-slate-200 rounded-lg text-xs font-sans animate-in fade-in zoom-in-95 duration-150 relative"
            >
              <button 
                onClick={() => {
                  setShowReceiptModal(false);
                  setSubBookingPayments([]);
                  if (isFinalPayment) navigate('/handover');
                }}
                className="no-print-close-btn absolute top-3 right-3 text-slate-400 hover:text-slate-650 p-1 bg-slate-50 hover:bg-slate-100 rounded-lg transition print:hidden"
                title={isFinalPayment ? 'Close & Go to Handover' : 'Close'}
              >
                <X className="h-4 w-4" />
              </button>

              {subBookingPayments.length > 1 && (
                <div className="mb-3 pb-2.5 border-b border-slate-200 flex items-center gap-2 flex-wrap print:hidden">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Split Receipts:</span>
                  {subBookingPayments.map((leg) => (
                    <button
                      key={leg.id}
                      type="button"
                      onClick={() => {
                        setSelectedPaymentForReceipt(leg);
                        setReceiptData(prev => ({
                          ...prev,
                          receiptNumber: leg.receiptNumber || prev?.receiptNumber,
                          paymentMethod: leg.paymentMethod,
                          generatedAt: leg.createdAt || prev?.generatedAt
                        }));
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        selectedPaymentForReceipt?.id === leg.id
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 border border-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {leg.receiptNumber || `#${leg.id}`} ({String(leg.paymentMethod || 'Cash').toUpperCase()})
                    </button>
                  ))}
                </div>
              )}

              {/* Header Section */}
              <div className="flex justify-between items-start border-b-2 border-emerald-800 pb-3 mb-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <img src={logoImg} alt="Serene Villa Logo" className="h-10 w-10 object-contain" />
                    <div>
                      <h2 className="text-lg font-extrabold text-emerald-800 tracking-tight leading-none">Serene Villa</h2>
                      <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">(Pvt) Ltd - Hiriketiya</p>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-650 leading-normal font-medium space-y-0.5 mt-1.5">
                    <p className="flex items-center gap-1"><MapPin size={9} className="text-emerald-800 shrink-0" /> Pehembiya Road, Hiriketiya, Dickwella.</p>
                    <p className="flex items-center gap-1"><Globe size={9} className="text-emerald-800 shrink-0" /> Serenehiriketiya@gmail.com</p>
                    <p className="flex items-center gap-1"><Phone size={9} className="text-emerald-800 shrink-0" /> <span>Hot line : +94 41 225 5204 / +94 70 499 8787</span></p>
                  </div>
                </div>

                <div className="text-right space-y-1">
                  <h1 className={`text-base font-black tracking-wide uppercase ${isFinalPayment ? 'text-blue-700' : 'text-emerald-800'}`}>{receiptTitle}</h1>
                  {isFinalPayment && <span className="inline-block bg-blue-100 text-blue-700 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">✓ Fully Settled</span>}
                  {(() => {
                    const isSubExtra = !!(associatedBooking?.bookingNumber && associatedBooking.bookingNumber.includes('/') && !associatedBooking.bookingNumber.includes('/DISC'));
                    const statusVal = selectedPaymentForReceipt?.paymentStatus || receiptData?.paymentStatus || associatedBooking?.paymentStatus;
                    if (isSubExtra && statusVal) {
                      const isPaid = statusVal === 'Paid';
                      return (
                        <span className={`inline-block text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider mb-1 ${
                          isPaid ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' : 'bg-amber-100 text-amber-800 border border-amber-300'
                        }`}>
                          {isPaid ? '✓ PAID' : '⚠ PAYMENT PENDING / UNPAID'}
                        </span>
                      );
                    }
                    return null;
                  })()}
                  <div className="inline-block border border-emerald-800/30 rounded-lg px-2.5 py-1.5 bg-emerald-50/20 text-[10px] text-left space-y-0.5 mt-1 print:bg-transparent">
                    <div className="flex gap-3 justify-between">
                      <span className="text-slate-500 font-semibold">Booking No:</span>
                      <span className="font-mono font-bold text-emerald-800">{bookingNoDisplay}</span>
                    </div>
                    <div className="flex gap-3 justify-between">
                      <span className="text-slate-500 font-semibold">Receipt No:</span>
                      <span className="font-mono font-bold text-slate-800">{receiptData.receiptNumber}</span>
                    </div>
                    <div className="flex gap-3 justify-between">
                      <span className="text-slate-500 font-semibold">Payment Method:</span>
                      <span className="font-bold text-emerald-800 uppercase tracking-wide">
                        {selectedPaymentForReceipt?.paymentMethod || receiptData?.paymentMethod || 'Cash'}
                      </span>
                    </div>
                    {(() => {
                      const isSubExtra = !!(associatedBooking?.bookingNumber && associatedBooking.bookingNumber.includes('/') && !associatedBooking.bookingNumber.includes('/DISC'));
                      const statusVal = selectedPaymentForReceipt?.paymentStatus || receiptData?.paymentStatus || associatedBooking?.paymentStatus;
                      if (isSubExtra && statusVal) {
                        return (
                          <div className="flex gap-3 justify-between">
                            <span className="text-slate-500 font-semibold">Status:</span>
                            <span className={`font-black uppercase tracking-wide ${statusVal === 'Paid' ? 'text-emerald-800' : 'text-amber-800'}`}>
                              {statusVal === 'Paid' ? 'PAID' : 'UNPAID'}
                            </span>
                          </div>
                        );
                      }
                      return null;
                    })()}
                    <div className="flex gap-3 justify-between">
                      <span className="text-slate-500 font-semibold">Date:</span>
                      <span className="font-bold text-slate-800">{(() => {
                        const rawD = selectedPaymentForReceipt?.paymentDate || receiptData?.generatedAt || receiptData?.paymentDate || selectedPaymentForReceipt?.createdAt;
                        if (!rawD) return new Date().toLocaleDateString();
                        const parsed = new Date(rawD);
                        return isNaN(parsed.getTime()) ? String(rawD).split('T')[0] : parsed.toLocaleDateString();
                      })()}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-[9px] font-extrabold text-emerald-800 uppercase mb-2 tracking-wider">RESERVATION DETAILS</div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-2 p-3 border border-slate-200 rounded-lg text-[11px] mb-4 bg-white">
                <div className="flex items-baseline gap-1.5"><span className="text-slate-500 font-semibold w-24 shrink-0">Guest Name</span><span className="font-bold text-slate-900 border-b border-dashed border-slate-200 flex-1 pb-0.5">{selectedReg?.guestName || associatedBooking?.guestName || ''}</span></div>
                <div className="flex items-baseline gap-1.5"><span className="text-slate-500 font-semibold w-24 shrink-0">Channel</span><span className="font-bold text-slate-900 border-b border-dashed border-slate-200 flex-1 pb-0.5">{associatedBooking?.bookingType || 'Direct Booking'}</span></div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-slate-500 font-semibold w-24 shrink-0">Check - in</span>
                  <span className="font-bold text-slate-900 border-b border-dashed border-slate-200 flex-1 pb-0.5">
                    {(() => {
                      let cIn = associatedBooking?.checkInDate || selectedReg?.checkInDate || '';
                      if (isConsolidatedBill) {
                        const validCheckIns = siblingBookings.map(b => b.checkInDate).filter(Boolean);
                        if (validCheckIns.length > 0) cIn = validCheckIns.reduce((min, d) => d < min ? d : min, validCheckIns[0]);
                      }
                      return cIn ? cIn.replace(/-/g, '.') : '';
                    })()}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-slate-500 font-semibold w-24 shrink-0">Check - out</span>
                  <span className="font-bold text-slate-900 border-b border-dashed border-slate-200 flex-1 pb-0.5">
                    {(() => {
                      let cOut = associatedBooking?.checkOutDate || selectedReg?.checkOutDate || '';
                      if (isConsolidatedBill) {
                        const validCheckOuts = siblingBookings.map(b => b.checkOutDate).filter(Boolean);
                        if (validCheckOuts.length > 0) cOut = validCheckOuts.reduce((max, d) => d > max ? d : max, validCheckOuts[0]);
                      }
                      return cOut ? cOut.replace(/-/g, '.') : '';
                    })()}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-slate-500 font-semibold w-24 shrink-0">Nights</span>
                  <span className="font-bold text-slate-900 border-b border-dashed border-slate-200 flex-1 pb-0.5">
                    {(() => {
                      let calcNights = associatedBooking?.numberOfNights || selectedReg?.numberOfNights || selectedReg?.nights || 1;
                      if (isConsolidatedBill) {
                        const validCheckIns = siblingBookings.map(b => b.checkInDate).filter(Boolean);
                        const validCheckOuts = siblingBookings.map(b => b.checkOutDate).filter(Boolean);
                        if (validCheckIns.length > 0 && validCheckOuts.length > 0) {
                          const minIn = validCheckIns.reduce((min, d) => d < min ? d : min, validCheckIns[0]);
                          const maxOut = validCheckOuts.reduce((max, d) => d > max ? d : max, validCheckOuts[0]);
                          const inD = new Date(minIn);
                          const outD = new Date(maxOut);
                          const diffDays = Math.round((outD.getTime() - inD.getTime()) / (1000 * 3600 * 24));
                          if (diffDays > 0) calcNights = diffDays;
                        }
                      } else if (isExtraNight && associatedBooking?.numberOfNights) {
                        calcNights = associatedBooking.numberOfNights;
                      }
                      return (
                        <>
                          {String(calcNights).padStart(2, '0')} nights {isExtraNight && <span className="text-amber-700 font-bold text-[10px]">(Extra Night)</span>}
                        </>
                      );
                    })()}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5"><span className="text-slate-500 font-semibold w-24 shrink-0">Basis</span><span className="font-bold text-slate-900 border-b border-dashed border-slate-200 flex-1 pb-0.5">{associatedBooking?.boardBasis || 'Bed & Breakfast'}</span></div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-slate-500 font-semibold w-24 shrink-0">Adults</span>
                  <span className="font-bold text-slate-900 border-b border-dashed border-slate-200 flex-1 pb-0.5">
                    {isExtraPerson ? '01 (Extra One Person)' : String(selectedReg?.adults || associatedBooking?.adults || 1).padStart(2, '0')}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-slate-500 font-semibold w-24 shrink-0">Children</span>
                  <span className="font-bold text-slate-900 border-b border-dashed border-slate-200 flex-1 pb-0.5">
                    {isExtraPerson ? '00' : String(selectedReg?.children || associatedBooking?.children || 0).padStart(2, '0')}
                  </span>
                </div>
              </div>

              <div className="mb-4">
                <table className="w-full border-collapse border border-emerald-800/30 text-[11px] print:border-slate-400">
                  <thead>
                    <tr style={{ backgroundColor: '#065f46', color: '#ffffff', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                      <th className="px-3 py-1.5 text-left uppercase text-[8px] tracking-wider" style={{ backgroundColor: '#065f46', color: '#ffffff', borderRight: '1px solid rgba(255,255,255,0.2)', width: '70%' }}>DESCRIPTION</th>
                      <th colSpan={2} className="px-3 py-1.5 text-center uppercase text-[8px] tracking-wider" style={{ backgroundColor: '#065f46', color: '#ffffff', width: '30%' }}>AMOUNT</th>
                    </tr>
                    <tr style={{ backgroundColor: '#ffffff', WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}>
                      <th style={{ backgroundColor: '#ffffff', border: '1px solid rgba(6, 95, 70, 0.2)', borderTop: 'none' }}></th>
                      <th className="px-3 py-1 text-center uppercase text-[8px] tracking-wider" style={{ backgroundColor: '#ffffff', color: '#1e293b', borderRight: '1px solid rgba(6, 95, 70, 0.2)', borderBottom: '1px solid rgba(6, 95, 70, 0.2)' }}>{dispCurr === 'LKR' ? 'RS.' : dispCurr}</th>
                      <th className="px-2 py-1 text-center uppercase text-[8px] tracking-wider" style={{ backgroundColor: '#ffffff', color: '#1e293b', borderBottom: '1px solid rgba(6, 95, 70, 0.2)' }}>CTS.</th>
                    </tr>
                  </thead>
                  <tbody className="font-semibold text-slate-800">
                    {itemizedRows.length > 0 ? (
                      itemizedRows.map((row, idx) => (
                        <tr key={idx} className="border-b border-emerald-800/20 print:border-slate-400">
                          <td className="border-r border-emerald-800/20 px-3 py-1.5 text-left print:border-slate-400">{row.description}</td>
                          <td className="border-r border-emerald-800/20 px-3 py-1.5 text-right font-mono print:border-slate-400">{row.amountVal}</td>
                          <td className="px-2 py-1.5 text-center font-mono border-emerald-800/20">{row.amountCts}</td>
                        </tr>
                      ))
                    ) : (
                      <tr className="border-b border-emerald-800/20 print:border-slate-400">
                        <td className="border-r border-emerald-800/20 px-3 py-1.5 text-left print:border-slate-400">{fallbackRow.description}</td>
                        <td className="border-r border-emerald-800/20 px-3 py-1.5 text-right font-mono print:border-slate-400">{fallbackRow.amountVal}</td>
                        <td className="px-2 py-1.5 text-center font-mono border-emerald-800/20">{fallbackRow.amountCts}</td>
                      </tr>
                    )}
                    <tr className="bg-emerald-50/10 font-bold text-slate-900 border-t-2 border-emerald-800/30 print:border-slate-400">
                      <td className="border-r border-emerald-800/20 px-3 py-2 text-right uppercase text-[8px] tracking-wider print:border-slate-400 font-extrabold" colSpan={1}>TOTAL VALUE</td>
                      <td className="border-r border-emerald-800/20 px-3 py-2 text-right font-mono font-bold print:border-slate-400 text-emerald-800">{Math.floor(dispTotalAmount).toLocaleString()}</td>
                      <td className="px-2 py-2 text-center font-mono font-bold text-emerald-800">{Math.round((dispTotalAmount - Math.floor(dispTotalAmount)) * 100).toString().padStart(2, '0')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4 text-[11px]">
                <div className="border border-dashed border-slate-200 rounded-lg p-2.5 text-slate-500 flex flex-col justify-between print:border-slate-300">
                  <div>
                    <p className="font-bold text-[8px] uppercase tracking-wider mb-0.5 text-slate-400">Payment Reference</p>
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-semibold text-slate-600">Method:</span>
                      <span className="font-bold font-mono text-emerald-800 uppercase px-1.5 py-0.5 bg-emerald-50 border border-emerald-200 rounded text-[10px]">
                        {selectedPaymentForReceipt?.paymentMethod || receiptData?.paymentMethod || 'Cash'}
                      </span>
                    </div>
                    <p className="font-mono text-slate-700 font-bold">{selectedPaymentForReceipt.referenceNumber || 'N/A'}</p>
                    {selectedPaymentForReceipt.remarks && (
                      <p className="mt-1 text-[10px] leading-snug">
                        <span className="font-bold">Remarks:</span> {selectedPaymentForReceipt.remarks.replace(/\[(?:Bank )?Charges: [\d.]+\]/g, '').replace(/\[Other Charges: [\d.]+\]/g, '').trim()}
                      </p>
                    )}
                  </div>
                  {(!isFinalPayment && !isExtraNight && !isExtraPerson && !isDiscountAdjusted && !isOriginalBill) && (
                    <div className="text-[10px] font-bold text-rose-600 tracking-wide mt-2">
                      * No refunds will be provided.
                    </div>
                  )}
                  <div className="text-[9px] text-slate-400 mt-2">
                    {isFinalPayment ? '* This is the final payment receipt. Account fully settled.' : '* Please preserve this receipt for final checkout subtraction.'}
                  </div>
                </div>

                {(() => {
                  const bCurr = bCurrRender;
                  const exRate = exRateRender;
                  const dispCurr = forceReceiptLkr ? 'LKR' : bCurr;
                  
                  // Sibling bookings calculation
                  const discBookings = siblingBookings.filter(b => b.bookingNumber && b.bookingNumber.includes('/DISC'));
                  // Discounts must ONLY be deducted on Discount Adjusted Invoices or Final Payment Receipts (never on Extra Night/Person bills or standard Advance receipts)
                  const shouldApplyDiscount = (isDiscountAdjusted || isFinalPayment) && !isOriginalBill;
                  const totalDiscountVal = shouldApplyDiscount ? discBookings.reduce((sum, b) => sum + Math.abs(parseFloat(b.totalAmount || b.amount || 0)), 0) : 0;

                  // Base Gross Booking Amount for this receipt
                  const grossTotAmt = roomChargesTotal / convFactor;
                  const dispGrossTotAmt = forceReceiptLkr && bCurr !== 'LKR' ? grossTotAmt * exRate : grossTotAmt;

                  // Net Booking Amount after discount deduction
                  const netTotAmt = Math.max(0, grossTotAmt - totalDiscountVal);
                  const dispNetTotAmt = forceReceiptLkr && bCurr !== 'LKR' ? netTotAmt * exRate : netTotAmt;

                  const isExtraSubBooking = isExtraNight || isExtraPerson;
                  const isExtraPaid = selectedPaymentForReceipt.paymentStatus === 'Paid' || associatedBooking?.paymentStatus === 'Paid';

                  let rawPaid = parseFloat(selectedPaymentForReceipt.amount || selectedPaymentForReceipt.amountInCurrency || 0);
                  if (isExtraSubBooking && !isExtraPaid && selectedPaymentForReceipt.id && String(selectedPaymentForReceipt.id).startsWith('extra-')) {
                    rawPaid = 0;
                  }
                  
                  // Parse Other Charges from remarks
                  const otherMatch = selectedPaymentForReceipt.remarks?.match(/\[Other Charges: ([\d.]+)\]/);
                  const otherVal = otherMatch ? parseFloat(otherMatch[1]) : 0;
                  
                  // Compute prior advance payments received prior to this payment (or marked as Advance)
                  const allVisiblePays = getVisiblePayments(advancePayments);
                  // For any payment (Advance, Final, etc.), find all payments completed BEFORE this specific payment
                  const priorAdvancePays = allVisiblePays.filter(p => {
                    if (p.id === selectedPaymentForReceipt.id) return false;
                    // Keep prior payments strictly before this payment by ID or index
                    const thisIdx = allVisiblePays.findIndex(item => item.id === selectedPaymentForReceipt.id);
                    const pIdx = allVisiblePays.findIndex(item => item.id === p.id);
                    return pIdx !== -1 && thisIdx !== -1 ? pIdx < thisIdx : (p.id < selectedPaymentForReceipt.id);
                  });
                  
                  const priorAdvancePaidBCurr = priorAdvancePays.reduce((sum, p) => {
                    const pCurr = (p.currencyCode || p.currency || bCurr).toUpperCase();
                    const pAmt = parseFloat(p.amountInCurrency || p.amount || 0);
                    const pLkr = parseFloat(p.convertedAmountLkr || p.amountLkr || 0);
                    const pExRate = parseFloat(p.exchangeRate) || exRate || 1;
                    if (pCurr === bCurr.toUpperCase()) return sum + pAmt;
                    if (bCurr.toUpperCase() === 'LKR') return sum + (pLkr > 0 ? pLkr : (pAmt * pExRate));
                    return sum + ((pLkr > 0 ? pLkr : pAmt) / (pExRate > 0 ? pExRate : 1));
                  }, 0);

                  const priorOtherChargesBCurr = priorAdvancePays.reduce((sum, p) => {
                    const pCurr = (p.currencyCode || p.currency || bCurr).toUpperCase();
                    const pExRate = parseFloat(p.exchangeRate) || exRate || 1;
                    const pOtherMatch = p.remarks?.match(/\[Other Charges: ([\d.]+)\]/);
                    const pOtherAmt = pOtherMatch ? parseFloat(pOtherMatch[1]) : 0;
                    const pOtherBCurr = pCurr === bCurr.toUpperCase() ? pOtherAmt : (bCurr.toUpperCase() === 'LKR' ? (pOtherAmt * pExRate) : (pOtherAmt / (pExRate > 0 ? pExRate : 1)));
                    return sum + pOtherBCurr;
                  }, 0);

                  const dispPriorAdvancePaid = isExtraSubBooking ? 0 : (forceReceiptLkr && bCurr !== 'LKR' ? (priorAdvancePaidBCurr * exRate) : priorAdvancePaidBCurr);

                  const pCurr = (selectedPaymentForReceipt.currencyCode || selectedPaymentForReceipt.currency || bCurr).toUpperCase();
                  const pLkrAmount = parseFloat(selectedPaymentForReceipt.convertedAmountLkr || selectedPaymentForReceipt.amountLkr || 0);
                  const pExRate = parseFloat(selectedPaymentForReceipt.exchangeRate) || exRate || 1;

                  let basePaidInBookingCurr = 0;
                  if (rawPaid === 0) {
                    basePaidInBookingCurr = 0;
                  } else if (pCurr === bCurr.toUpperCase()) {
                    basePaidInBookingCurr = rawPaid;
                  } else if (bCurr.toUpperCase() === 'LKR') {
                    basePaidInBookingCurr = pLkrAmount > 0 ? pLkrAmount : (rawPaid * pExRate);
                  } else {
                    basePaidInBookingCurr = (pLkrAmount > 0 ? pLkrAmount : rawPaid) / (pExRate > 0 ? pExRate : 1);
                  }

                  const otherDispVal = forceReceiptLkr 
                    ? (pCurr === 'LKR' ? otherVal : (otherVal * exRate))
                    : (pCurr === 'LKR' ? (otherVal / exRate) : otherVal);

                  const otherValBCurr = pCurr === bCurr.toUpperCase() 
                    ? otherVal 
                    : (bCurr.toUpperCase() === 'LKR' ? (otherVal * pExRate) : (otherVal / (pExRate > 0 ? pExRate : 1)));

                  const totalOtherChargesUpToThisBCurr = isExtraSubBooking ? otherValBCurr : (priorOtherChargesBCurr + otherValBCurr);
                  const netPayableBCurr = Math.max(0, grossTotAmt - totalDiscountVal - otherValBCurr);
                  const dispNetPayable = forceReceiptLkr ? netPayableBCurr * exRate : netPayableBCurr;

                  // If the payment recorded amount equals the full gross amount before other charge adjustment,
                  // the net settlement actually paid is (paid - other charges)
                  const actualPaidDisplayAmt = (isFinalPayment && otherVal > 0 && Math.abs(basePaidInBookingCurr - grossTotAmt) < 0.01)
                    ? (forceReceiptLkr ? (basePaidInBookingCurr - otherValBCurr) * exRate : (basePaidInBookingCurr - otherValBCurr))
                    : (forceReceiptLkr ? (bCurr === 'LKR' ? basePaidInBookingCurr : (basePaidInBookingCurr * exRate)) : basePaidInBookingCurr);

                  const actualPaidThisBCurr = (isFinalPayment && otherVal > 0 && Math.abs(basePaidInBookingCurr - grossTotAmt) < 0.01)
                    ? (basePaidInBookingCurr - otherValBCurr)
                    : basePaidInBookingCurr;

                  const totalNetPaidUpToThisBCurr = isExtraSubBooking ? actualPaidThisBCurr : (priorAdvancePaidBCurr + actualPaidThisBCurr);
                  const totalNetPaidUpToThisDisplay = forceReceiptLkr
                    ? (bCurr === 'LKR' ? totalNetPaidUpToThisBCurr : (totalNetPaidUpToThisBCurr * exRate))
                    : totalNetPaidUpToThisBCurr;

                  const totalOtherChargesUpToThisDisplay = forceReceiptLkr
                    ? (bCurr === 'LKR' ? totalOtherChargesUpToThisBCurr : (totalOtherChargesUpToThisBCurr * exRate))
                    : totalOtherChargesUpToThisBCurr;

                  const showExRate = !forceReceiptLkr && (bCurr !== 'LKR') && Boolean(associatedBooking?.showExchangeRateOnBill || receiptData?.showExchangeRateOnBill);

                  let remBal = 0;
                  if (isFinalPayment) {
                    remBal = 0;
                  } else if (isExtraNight || isExtraPerson) {
                    remBal = Math.max(0, dispNetPayable - actualPaidDisplayAmt);
                  } else {
                    remBal = Math.max(0, dispGrossTotAmt - (forceReceiptLkr && bCurr !== 'LKR' ? totalDiscountVal * exRate : totalDiscountVal) - totalOtherChargesUpToThisDisplay - totalNetPaidUpToThisDisplay);
                  }
                  
                  // Converted Amount in LKR for this receipt payment (paid room settlement * exchange rate)
                  const convertedAmountLkr = selectedPaymentForReceipt.convertedAmountLkr || (actualPaidDisplayAmt * (bCurr === 'LKR' ? 1 : exRate));

                  const dispGrossAdvance = otherVal > 0 ? (actualPaidDisplayAmt + otherDispVal) : actualPaidDisplayAmt;

                  return (
                    <div className="border border-slate-700/60 rounded-lg p-3 bg-white space-y-1.5 shadow-2xs print:border-slate-400">
                      <div className="flex justify-between items-center pb-0.5 border-b border-slate-100">
                        <span className="text-slate-500 font-semibold whitespace-nowrap">Total Booking Amount:</span>
                        <span className="font-bold text-slate-800 whitespace-nowrap ml-2">{dispCurr} {dispGrossTotAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                      </div>

                      {totalDiscountVal > 0 && shouldApplyDiscount && (
                        <div className="flex justify-between items-center pb-0.5 border-b border-slate-100 text-rose-600 bg-rose-50/50 px-1 py-0.5 rounded">
                          <span className="font-semibold whitespace-nowrap">Discount Deducted:</span>
                          <span className="font-bold font-mono whitespace-nowrap ml-2">-{dispCurr} {(forceReceiptLkr && bCurr !== 'LKR' ? totalDiscountVal * exRate : totalDiscountVal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      )}

                      {/* Advance Payments Received earlier (Shown whenever prior advance exists) */}
                      {dispPriorAdvancePaid > 0 && (
                        <div className="flex justify-between items-center pb-0.5 border-b border-slate-100 text-emerald-700 bg-emerald-50/50 px-1 py-0.5 rounded">
                          <span className="font-semibold whitespace-nowrap">Advance Paid Earlier:</span>
                          <span className="font-bold font-mono whitespace-nowrap ml-2">-{dispCurr} {dispPriorAdvancePaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      )}

                      {/* Advance Payment / Gross Settlement */}
                      {actualPaidDisplayAmt > 0 && (
                        <div className="flex justify-between items-center pb-0.5 border-b border-slate-100">
                          <span className="text-slate-600 font-semibold whitespace-nowrap">
                            {isFinalPayment 
                              ? 'Final Settlement:' 
                              : (isExtraNight || isExtraPerson)
                              ? 'Payment Amount:'
                              : 'Advance Payment:'
                            }
                          </span>
                          <span className="font-bold text-slate-900 whitespace-nowrap ml-2">
                            {dispCurr} {dispGrossAdvance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      )}

                      {/* Other Charge (Deduction / Commission) */}
                      {otherVal > 0 && (
                        <div className="flex justify-between items-center pb-0.5 border-b border-slate-100 text-amber-700 bg-amber-50/40 px-1 py-0.5 rounded">
                          <span className="font-semibold whitespace-nowrap">Other Charge:</span>
                          <span className="font-bold font-mono whitespace-nowrap ml-2">
                            - {dispCurr} {otherDispVal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      )}

                      {/* Down to / Net Paid (Received) */}
                      {otherVal > 0 && actualPaidDisplayAmt > 0 && (
                        <div className="flex justify-between items-center pb-0.5 border-b border-slate-200 font-bold text-slate-900 bg-slate-50/80 px-1 py-0.5 rounded">
                          <span className="text-slate-700 whitespace-nowrap font-bold">Down to (Paid):</span>
                          <span className="font-mono whitespace-nowrap ml-2 text-emerald-700 font-extrabold">{dispCurr} {actualPaidDisplayAmt.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      )}

                      {cardFeeVal > 0 && (
                        <div className="flex justify-between items-center pb-0.5 border-b border-slate-100">
                          <span className="text-slate-700 font-bold whitespace-nowrap">CHARGES:</span>
                          <span className="font-bold text-slate-900 whitespace-nowrap ml-2">
                            {dispCurr} {(dispCurr === 'LKR' ? (cardFeeVal < (rawPaid * 0.01) ? cardFeeVal * exRate : cardFeeVal) : (cardFeeVal > (rawPaid * 0.5) ? cardFeeVal / exRate : cardFeeVal)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      )}

                      {/* Web Booking Conversion breakdown ONLY when showExchangeRateOnBill toggle is enabled */}
                      {showExRate && (
                        <>
                          <div className="flex justify-between items-center pb-0.5 border-b border-slate-100 text-[10px]">
                            <span className="text-slate-500 whitespace-nowrap">Exchange Rate:</span>
                            <span className="font-medium text-slate-700 whitespace-nowrap ml-2">{exRate}</span>
                          </div>
                          <div className="flex justify-between items-center pb-0.5 border-b border-slate-100">
                            <span className="text-slate-500 font-semibold whitespace-nowrap">Exchange Amount (LKR):</span>
                            <span className="font-bold text-slate-900 whitespace-nowrap ml-2">
                              LKR {(convertedAmountLkr > 0 ? convertedAmountLkr : (actualPaidDisplayAmt * exRate)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>
                        </>
                      )}

                      <div className="flex justify-between items-center pt-1 font-bold text-sm border-t-2 border-slate-700/60 mt-1">
                        <span className="text-slate-900 font-black text-xs whitespace-nowrap">Remaining Balance:</span>
                        <span className="font-mono text-xs text-slate-900 whitespace-nowrap ml-2">
                          {dispCurr} {remBal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                      {isFinalPayment && (
                        <div className="text-center mt-1 pt-0.5">
                          <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">✓ FULLY PAID</span>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="flex justify-between items-end mt-8 pt-4 border-t border-slate-100 print:mt-16">
                <div className="text-center w-48">
                  <div className="border-b border-slate-300 w-full mb-2 h-4"></div>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500 mt-0.5">Guest Signature</p>
                </div>
                
                <div className="text-center w-48">
                  <div className="border-b border-slate-300 w-full mb-2 h-4"></div>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500 mt-0.5">Received By</p>
                </div>
              </div>

              {/* Metadata / Timestamp */}
              <div className="flex justify-between text-[8px] text-slate-400 mt-6 pt-3 border-t border-slate-100/50 print:mt-10">
                <span>Printed: {new Date().toLocaleString()}</span>
                <span>Staff: {receiptData.generatedBy || 'Front Office'}</span>
              </div>

              {/* Print & Share Buttons */}
              <div className="no-print-action-bar flex gap-2 pt-4 mt-4 border-t border-slate-100 print:hidden justify-end flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setShowReceiptModal(false);
                    if (isFinalPayment) navigate('/handover');
                  }}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-1.5 px-4 rounded-lg flex items-center justify-center gap-1 transition text-[11px] cursor-pointer"
                >
                  <X size={11} /> Close
                </button>
                <button
                  type="button"
                  onClick={handleWhatsAppShare}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 px-3 rounded-lg flex items-center justify-center gap-1 transition text-[11px] cursor-pointer"
                >
                  <Share2 size={11} /> Share
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPDF}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-bold py-1.5 px-3.5 rounded-lg flex items-center justify-center gap-1 transition text-[11px] cursor-pointer shadow-sm"
                >
                  <Download size={11} /> Download
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForceReceiptLkr(true);
                    setTimeout(() => {
                      window.print();
                    }, 150);
                  }}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-1.5 px-3.5 rounded-lg flex items-center justify-center gap-1 transition text-[11px] cursor-pointer shadow-sm"
                >
                  <Printer size={11} /> Print in LKR
                </button>
                {bCurrRender !== 'LKR' && (
                  <button
                    type="button"
                    onClick={() => {
                      setForceReceiptLkr(false);
                      setTimeout(() => {
                        window.print();
                      }, 150);
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 px-3.5 rounded-lg flex items-center justify-center gap-1 transition text-[11px] cursor-pointer shadow-sm"
                  >
                    <Printer size={11} /> Print in {bCurrRender}
                  </button>
                )}
                {isFinalPayment && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowReceiptModal(false);
                      navigate('/handover');
                    }}
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-1.5 px-4 rounded-lg flex items-center justify-center gap-1.5 transition text-[11px] cursor-pointer shadow-md"
                  >
                    <ArrowRight size={11} /> Go to Handover
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Bank Slip & Passport Modal Image Preview */}
      {selectedSlipPreview && (() => {
        const isPassport = selectedSlipPreview.id === 'passport-nic';
        return (
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print">
            <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-5 flex flex-col space-y-3.5">
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <FileText className="text-emerald-600" size={16} />
                    {isPassport ? 'Passport / NIC Document Preview' : `Bank Payment Slip - ${selectedSlipPreview.paymentType}`}
                  </h3>
                  {!isPassport && (
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Paid Date: {selectedSlipPreview.paidDate} | {BANK_ACCOUNTS[selectedSlipPreview.bankKey]?.bankName || ''} (Acc: {BANK_ACCOUNTS[selectedSlipPreview.bankKey]?.accountNumber || ''})
                    </p>
                  )}
                  {isPassport && (
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Uploaded Guest Identity Document / Card
                    </p>
                  )}
                </div>
                <button
                  onClick={() => setSelectedSlipPreview(null)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-50 rounded-lg transition cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              
              <div className="flex-1 overflow-auto max-h-[70vh] border border-slate-200 rounded-xl bg-slate-50 p-3 flex justify-center items-center">
                {selectedSlipPreview.slipUrl?.startsWith('data:application/pdf') ? (
                  <iframe src={selectedSlipPreview.slipUrl} className="w-full h-[500px] rounded-lg" title="PDF Slip" />
                ) : (
                  <img src={selectedSlipPreview.slipUrl} alt={isPassport ? "Passport / NIC" : "Bank Slip"} className="max-w-full max-h-[65vh] object-contain rounded-lg shadow-sm" />
                )}
              </div>

              <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-xs">
                <a
                  href={selectedSlipPreview.slipUrl}
                  download={selectedSlipPreview.fileName || (isPassport ? 'passport_document.png' : 'bank_slip.png')}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 transition shadow-sm cursor-pointer"
                >
                  <Download size={13} /> {isPassport ? 'Download Document' : 'Download Slip'}
                </a>
                <button
                  onClick={() => setSelectedSlipPreview(null)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-5 py-2 rounded-xl transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Extra Night Modal */}
      {showExtraNightModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-5 flex flex-col space-y-3.5">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Calendar className="text-emerald-600" size={16} /> Add Extra Night Booking
              </h3>
              <button onClick={() => setShowExtraNightModal(false)} className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-50 rounded-lg transition cursor-pointer">
                <X size={18} />
              </button>
            </div>
            
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (!selectedReg || !associatedBooking) return;
              try {
                // Find next unique suffix (e.g. /1N, /2N, /3N)
                let suffixIndex = 1;
                let newBNum = `${associatedBooking.bookingNumber}/${suffixIndex}N`;
                while (bookings.some(b => b.bookingNumber && b.bookingNumber.trim().toLowerCase() === newBNum.toLowerCase())) {
                  suffixIndex++;
                  newBNum = `${associatedBooking.bookingNumber}/${suffixIndex}N`;
                }

                const totalNights = parseInt(extraNightForm.numberOfNights, 10) || 1;
                
                const selectedRooms = (extraNightForm.allocatedRooms && extraNightForm.allocatedRooms.length > 0)
                  ? extraNightForm.allocatedRooms.filter(r => r.selected)
                  : [];
                
                if (selectedRooms.length === 0 && !extraNightForm.room) {
                  throw new Error('Please select at least one room for the extra night');
                }

                const roomNums = selectedRooms.length > 0 
                  ? selectedRooms.map(r => r.roomNumber).join(', ') 
                  : (extraNightForm.room || associatedBooking.roomNumber);
                const roomTypes = selectedRooms.length > 0 
                  ? selectedRooms.map(r => r.roomType).join(', ') 
                  : (associatedBooking.roomType || 'Deluxe Room');
                
                const totalExtraAmount = selectedRooms.length > 0
                  ? selectedRooms.reduce((sum, r) => sum + (parseFloat(r.price) || 0), 0)
                  : parseFloat(extraNightForm.amount || 0);

                const roomPricesArray = selectedRooms.map(r => ({
                  roomNumber: r.roomNumber,
                  roomType: r.roomType,
                  rate: parseFloat(r.rate || 0),
                  nights: totalNights,
                  price: parseFloat(r.price || 0)
                }));

                const remarksWithPayment = extraNightForm.remarks 
                  ? `${extraNightForm.remarks} | Payment Method: ${extraNightForm.paymentMethod || 'Cash'}`
                  : `Extra Night addition | Payment Method: ${extraNightForm.paymentMethod || 'Cash'}`;

                const payload = {
                  guestRegistrationId: selectedReg.id,
                  bookingNumber: newBNum,
                  roomNumber: roomNums,
                  roomType: roomTypes,
                  roomPrices: roomPricesArray.length > 0 ? JSON.stringify(roomPricesArray) : null,
                  bookingType: 'Direct',
                  boardBasis: associatedBooking.boardBasis || 'Room Only',
                  paymentMethod: extraNightForm.paymentMethod || 'Cash',
                  remarks: remarksWithPayment,
                  amount: totalExtraAmount,
                  totalAmount: totalExtraAmount,
                  currency: extraNightForm.currencyCode,
                  currencyCode: extraNightForm.currencyCode,
                  checkInDate: extraNightForm.checkInDate || associatedBooking?.checkOutDate || selectedReg?.checkOutDate,
                  checkOutDate: extraNightForm.checkOutDate,
                  numberOfNights: totalNights,
                  status: 'Confirmed',
                  propertyId: 2
                };
                
                const response = await fetch(`${API_BASE}/bookings/create-extra`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(payload)
                });
                
                if (!response.ok) {
                  const errorText = await response.text();
                  throw new Error(errorText || 'Failed to create extra night booking');
                }

                const createdBooking = await response.json();
                
                // Immediately synchronize local bookings state
                setBookings(prev => {
                  const filtered = prev.filter(b => b.id !== createdBooking.id && b.bookingNumber !== createdBooking.bookingNumber);
                  return [...filtered, createdBooking];
                });
                
                setShowExtraNightModal(false);
                setExtraNightForm({ amount: '', currencyCode: 'USD', remarks: '', room: '', allocatedRooms: [], checkInDate: '', checkOutDate: '', numberOfNights: 1 });
                fetchRegistrations();
                await showAlert({
                  title: 'Extra Night Added',
                  message: 'Extra Night booking added successfully!',
                  type: 'success'
                });
              } catch(err) {
                await showAlert({
                  title: 'Action Failed',
                  message: err.message,
                  type: 'danger'
                });
              }
            }} className="space-y-3.5 text-xs">
              
              {/* Check-In and Check-Out Dates */}
              <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Check-in Date <span className="text-[9px] text-emerald-600 font-semibold">(From Previous Checkout)</span>
                  </label>
                  <input
                    type="date"
                    value={extraNightForm.checkInDate}
                    readOnly
                    className="w-full bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1.5 font-bold text-slate-700 text-xs cursor-not-allowed focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Check-out Date <span className="text-[9px] text-emerald-600 font-semibold">({extraNightForm.numberOfNights} {extraNightForm.numberOfNights === 1 ? 'Night' : 'Nights'})</span>
                  </label>
                  <input
                    type="date"
                    min={extraNightForm.checkInDate}
                    value={extraNightForm.checkOutDate}
                    onChange={(e) => {
                      const newOut = e.target.value;
                      if (!newOut) return;
                      const inDate = new Date(extraNightForm.checkInDate);
                      const outDate = new Date(newOut);
                      const diffTime = outDate.getTime() - inDate.getTime();
                      const diffDays = Math.max(1, Math.round(diffTime / (1000 * 3600 * 24)));
                      
                      setExtraNightForm(prev => ({
                        ...prev,
                        checkOutDate: newOut,
                        numberOfNights: diffDays
                      }));
                    }}
                    className="w-full bg-white border border-emerald-300 rounded-lg px-2.5 py-1.5 font-bold text-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                    required
                  />
                </div>
              </div>

              {/* Room Number(s) Multi-Select Dropdown */}
              <div className="space-y-1.5 relative">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">ROOM NUMBER(S)</label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsExtraNightRoomDropdownOpen(!isExtraNightRoomDropdownOpen)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 font-medium text-slate-800 text-xs text-left flex justify-between items-center cursor-pointer shadow-2xs hover:border-slate-300 transition"
                  >
                    <span className="truncate text-slate-700">
                      {extraNightForm.room 
                        ? (extraNightForm.room.startsWith('Room') ? extraNightForm.room : `Room ${extraNightForm.room}`) 
                        : 'Select Rooms...'}
                    </span>
                    <span className="text-[9px] text-slate-400 font-bold ml-1">▼</span>
                  </button>

                  {isExtraNightRoomDropdownOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setIsExtraNightRoomDropdownOpen(false)}></div>
                      <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-20 max-h-48 overflow-y-auto p-1.5 space-y-0.5 select-none">
                        {rooms.map((room) => {
                          const cleanTarget = cleanRoomNumber(room.roomNumber);
                          const currentAllocated = extraNightForm.allocatedRooms || [];
                          const isChecked = currentAllocated.some(r => cleanRoomNumber(r.roomNumber) === cleanTarget);

                          return (
                            <label 
                              key={room.id || room.roomNumber} 
                              className="flex items-center gap-2 px-2.5 py-1.5 hover:bg-slate-50 rounded-lg cursor-pointer text-xs text-slate-700 font-medium transition"
                            >
                              <input 
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {
                                  let newAllocated;
                                  if (isChecked) {
                                    newAllocated = currentAllocated.filter(r => cleanRoomNumber(r.roomNumber) !== cleanTarget);
                                  } else {
                                    const defaultRate = parseFloat(room.price || 0);
                                    const totalNights = parseInt(extraNightForm.numberOfNights, 10) || 1;
                                    const calculatedPrice = (defaultRate * totalNights).toFixed(2);
                                    newAllocated = [
                                      ...currentAllocated,
                                      {
                                        roomType: room.roomType || 'Deluxe Room',
                                        roomNumber: cleanTarget,
                                        rate: defaultRate,
                                        price: calculatedPrice,
                                        selected: true
                                      }
                                    ];
                                  }

                                  const roomString = newAllocated.map(r => r.roomNumber).join(', ');
                                  const totalSum = newAllocated.reduce((sum, item) => sum + (parseFloat(item.price) || 0), 0);

                                  setExtraNightForm(prev => ({
                                    ...prev,
                                    room: roomString,
                                    allocatedRooms: newAllocated,
                                    amount: totalSum.toFixed(2)
                                  }));
                                }}
                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5 accent-emerald-600 cursor-pointer"
                              />
                              <span>{cleanTarget} - {room.roomType} ({room.status})</span>
                            </label>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* ROOM ALLOCATIONS & PRICES (Screenshot 2) */}
              {extraNightForm.allocatedRooms && extraNightForm.allocatedRooms.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="flex justify-between items-center pb-1 border-b border-slate-200/60">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-semibold">
                      ROOM ALLOCATIONS & PRICES
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">TABLE CURRENCY:</span>
                      <select
                        value={extraNightForm.currencyCode}
                        onChange={(e) => setExtraNightForm(prev => ({ ...prev, currencyCode: e.target.value }))}
                        className="bg-white border border-slate-200 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-slate-700 focus:outline-none cursor-pointer"
                      >
                        <option value="USD">USD</option>
                        <option value="LKR">LKR</option>
                        <option value="EUR">EUR</option>
                        <option value="AUD">AUD</option>
                      </select>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-[9px]">
                          <th className="pb-1.5 font-semibold">ROOM NAME</th>
                          <th className="pb-1.5 font-semibold">ROOM NUMBER</th>
                          <th className="pb-1.5 font-semibold w-36 text-right">PRICE ({extraNightForm.currencyCode})</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {extraNightForm.allocatedRooms.map((item, idx) => (
                          <tr key={idx} className="text-slate-700">
                            <td className="py-2 pr-2 font-medium">{item.roomType}</td>
                            <td className="py-2 pr-2 font-mono font-bold text-slate-900">{item.roomNumber}</td>
                            <td className="py-1 text-right">
                              <div className="inline-flex items-center gap-1.5 justify-end">
                                <span className="text-[10px] text-slate-400 font-bold font-mono">{extraNightForm.currencyCode}</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  value={item.price}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    const updated = [...extraNightForm.allocatedRooms];
                                    const numVal = parseFloat(val) || 0;
                                    updated[idx] = {
                                      ...updated[idx],
                                      price: val,
                                      rate: numVal
                                    };
                                    const totalSum = updated.reduce((sum, r) => sum + (parseFloat(r.price) || 0), 0);
                                    setExtraNightForm(prev => ({
                                      ...prev,
                                      allocatedRooms: updated,
                                      amount: totalSum.toFixed(2)
                                    }));
                                  }}
                                  className="w-24 bg-white border border-slate-200 rounded-md px-2 py-1 text-right text-slate-800 focus:outline-none font-bold font-mono text-xs focus:border-emerald-500"
                                />
                              </div>
                            </td>
                          </tr>
                        ))}
                        <tr className="border-t-2 border-slate-200 text-slate-900 font-bold bg-slate-100/50">
                          <td className="py-2.5 pl-2 font-bold" colSpan={2}>Total Sum</td>
                          <td className="py-2.5 pr-2 text-right font-mono font-bold text-slate-900">
                            {extraNightForm.currencyCode} {(parseFloat(extraNightForm.amount) || 0).toFixed(2)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Payment Method</label>
                  <select
                    value={extraNightForm.paymentMethod || 'Cash'}
                    onChange={(e) => setExtraNightForm({ ...extraNightForm, paymentMethod: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-bold text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                    <option value="Online">Online / Bank Transfer</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Remarks</label>
                  <input
                    type="text"
                    placeholder="e.g. Extra night at checkout"
                    value={extraNightForm.remarks}
                    onChange={(e) => setExtraNightForm({...extraNightForm, remarks: e.target.value})}
                    className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-medium text-slate-800 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowExtraNightModal(false)} className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2 rounded-xl transition cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 rounded-xl transition cursor-pointer shadow-sm">
                  Add Extra Night
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Extra Person Modal */}
      {showExtraPersonModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-5 flex flex-col space-y-3.5">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <User className="text-emerald-600" size={16} /> Add Extra Person Booking
              </h3>
              <button onClick={() => setShowExtraPersonModal(false)} className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-50 rounded-lg transition cursor-pointer">
                <X size={18} />
              </button>
            </div>
            
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (!selectedReg || !associatedBooking) return;
              try {
                // Find next unique suffix (e.g. /1P, /2P, /3P)
                let suffixIndex = 1;
                let newBNum = `${associatedBooking.bookingNumber}/${suffixIndex}P`;
                while (bookings.some(b => b.bookingNumber && b.bookingNumber.trim().toLowerCase() === newBNum.toLowerCase())) {
                  suffixIndex++;
                  newBNum = `${associatedBooking.bookingNumber}/${suffixIndex}P`;
                }

                const selectedRooms = (extraPersonForm.allocatedRooms && extraPersonForm.allocatedRooms.length > 0)
                  ? extraPersonForm.allocatedRooms.filter(r => r.selected)
                  : [];
                
                if (selectedRooms.length === 0 && !extraPersonForm.room) {
                  throw new Error('Please select at least one room for the extra person');
                }

                const roomNums = selectedRooms.length > 0 
                  ? selectedRooms.map(r => r.roomNumber).join(', ') 
                  : (extraPersonForm.room || associatedBooking.roomNumber);
                const roomTypes = selectedRooms.length > 0 
                  ? selectedRooms.map(r => r.roomType).join(', ') 
                  : (associatedBooking.roomType || 'Deluxe Room');
                
                const totalExtraAmount = selectedRooms.length > 0
                  ? selectedRooms.reduce((sum, r) => sum + (parseFloat(r.price) || 0), 0)
                  : parseFloat(extraPersonForm.amount || 0);

                const roomPricesArray = selectedRooms.map(r => ({
                  roomNumber: r.roomNumber,
                  roomType: r.roomType,
                  rate: parseFloat(r.price || 0),
                  nights: 1,
                  price: parseFloat(r.price || 0)
                }));

                const remarksWithPayment = extraPersonForm.remarks 
                  ? `${extraPersonForm.remarks} | Payment Method: ${extraPersonForm.paymentMethod || 'Cash'}`
                  : `Extra Person addition | Payment Method: ${extraPersonForm.paymentMethod || 'Cash'}`;

                const payload = {
                  guestRegistrationId: selectedReg.id,
                  bookingNumber: newBNum,
                  roomNumber: roomNums,
                  roomType: roomTypes,
                  roomPrices: roomPricesArray.length > 0 ? JSON.stringify(roomPricesArray) : null,
                  bookingType: 'Direct',
                  boardBasis: associatedBooking.boardBasis || 'Room Only',
                  paymentMethod: extraPersonForm.paymentMethod || 'Cash',
                  remarks: remarksWithPayment,
                  amount: totalExtraAmount,
                  totalAmount: totalExtraAmount,
                  currency: extraPersonForm.currencyCode,
                  currencyCode: extraPersonForm.currencyCode,
                  checkInDate: associatedBooking?.checkInDate || selectedReg?.checkInDate || new Date().toISOString().split('T')[0],
                  checkOutDate: associatedBooking?.checkOutDate || selectedReg?.checkOutDate || new Date(Date.now() + 86400000).toISOString().split('T')[0],
                  numberOfNights: 1,
                  status: 'Confirmed',
                  propertyId: 2
                };
                
                const response = await fetch(`${API_BASE}/bookings/create-extra`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(payload)
                });
                
                if (!response.ok) {
                  const errorText = await response.text();
                  throw new Error(errorText || 'Failed to create extra person booking');
                }

                const createdBooking = await response.json();
                
                // Immediately synchronize local bookings state
                setBookings(prev => {
                  const filtered = prev.filter(b => b.id !== createdBooking.id && b.bookingNumber !== createdBooking.bookingNumber);
                  return [...filtered, createdBooking];
                });
                
                setShowExtraPersonModal(false);
                setExtraPersonForm({ amount: '', currencyCode: 'USD', remarks: '', room: '', allocatedRooms: [] });
                fetchRegistrations();
                await showAlert({
                  title: 'Extra Person Added',
                  message: 'Extra Person booking added successfully!',
                  type: 'success'
                });
              } catch(err) {
                await showAlert({
                  title: 'Action Failed',
                  message: err.message,
                  type: 'danger'
                });
              }
            }} className="space-y-3.5 text-xs">
              
              {/* Room Number(s) Multi-Select Dropdown */}
              <div className="space-y-1.5 relative">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">SELECT ROOM NUMBER(S)</label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsExtraPersonRoomDropdownOpen(!isExtraPersonRoomDropdownOpen)}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 font-medium text-slate-800 text-xs text-left flex justify-between items-center cursor-pointer shadow-2xs hover:border-slate-300 transition"
                  >
                    <span className="truncate text-slate-700">
                      {extraPersonForm.room 
                        ? (extraPersonForm.room.startsWith('Room') ? extraPersonForm.room : `Room ${extraPersonForm.room}`) 
                        : 'Select Rooms...'}
                    </span>
                    <span className="text-[9px] text-slate-400 font-bold ml-1">▼</span>
                  </button>

                  {isExtraPersonRoomDropdownOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setIsExtraPersonRoomDropdownOpen(false)}></div>
                      <div className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-20 max-h-48 overflow-y-auto p-1.5 space-y-0.5 select-none">
                        {rooms.map((room) => {
                          const cleanTarget = cleanRoomNumber(room.roomNumber);
                          const currentAllocated = extraPersonForm.allocatedRooms || [];
                          const isChecked = currentAllocated.some(r => cleanRoomNumber(r.roomNumber) === cleanTarget);

                          return (
                            <label 
                              key={room.id || room.roomNumber} 
                              className="flex items-center gap-2 px-2.5 py-1.5 hover:bg-slate-50 rounded-lg cursor-pointer text-xs text-slate-700 font-medium transition"
                            >
                              <input 
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {
                                  let newAllocated;
                                  if (isChecked) {
                                    newAllocated = currentAllocated.filter(r => cleanRoomNumber(r.roomNumber) !== cleanTarget);
                                  } else {
                                    newAllocated = [
                                      ...currentAllocated,
                                      {
                                        roomType: room.roomType || 'Deluxe Room',
                                        roomNumber: cleanTarget,
                                        price: '',
                                        selected: true
                                      }
                                    ];
                                  }

                                  const roomString = newAllocated.map(r => r.roomNumber).join(', ');
                                  const totalSum = newAllocated.reduce((sum, item) => sum + (parseFloat(item.price) || 0), 0);

                                  setExtraPersonForm(prev => ({
                                    ...prev,
                                    room: roomString,
                                    allocatedRooms: newAllocated,
                                    amount: totalSum > 0 ? totalSum.toFixed(2) : ''
                                  }));
                                }}
                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5 accent-emerald-600 cursor-pointer"
                              />
                              <span>{cleanTarget} - {room.roomType} ({room.status})</span>
                            </label>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* ROOM ALLOCATIONS & PRICES */}
              {extraPersonForm.allocatedRooms && extraPersonForm.allocatedRooms.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="flex justify-between items-center pb-1 border-b border-slate-200/60">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider font-semibold">
                      ROOM ALLOCATIONS & PRICES
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">TABLE CURRENCY:</span>
                      <select
                        value={extraPersonForm.currencyCode}
                        onChange={(e) => setExtraPersonForm(prev => ({ ...prev, currencyCode: e.target.value }))}
                        className="bg-white border border-slate-200 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-slate-700 focus:outline-none cursor-pointer"
                      >
                        <option value="USD">USD</option>
                        <option value="LKR">LKR</option>
                        <option value="EUR">EUR</option>
                        <option value="AUD">AUD</option>
                      </select>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-400 font-bold uppercase tracking-wider text-[9px]">
                          <th className="pb-1.5 font-semibold">ROOM NAME</th>
                          <th className="pb-1.5 font-semibold">ROOM NUMBER</th>
                          <th className="pb-1.5 font-semibold w-36 text-right">PRICE ({extraPersonForm.currencyCode})</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {extraPersonForm.allocatedRooms.map((item, idx) => (
                          <tr key={idx} className="text-slate-700">
                            <td className="py-2 pr-2 font-medium">{item.roomType}</td>
                            <td className="py-2 pr-2 font-mono font-bold text-slate-900">{item.roomNumber}</td>
                            <td className="py-1 text-right">
                              <div className="inline-flex items-center gap-1.5 justify-end">
                                <span className="text-[10px] text-slate-400 font-bold font-mono">{extraPersonForm.currencyCode}</span>
                                <input
                                  type="number"
                                  step="0.01"
                                  placeholder="0.00"
                                  value={item.price}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    const updated = [...extraPersonForm.allocatedRooms];
                                    updated[idx] = {
                                      ...updated[idx],
                                      price: val
                                    };
                                    const totalSum = updated.reduce((sum, r) => sum + (parseFloat(r.price) || 0), 0);
                                    setExtraPersonForm(prev => ({
                                      ...prev,
                                      allocatedRooms: updated,
                                      amount: totalSum > 0 ? totalSum.toFixed(2) : ''
                                    }));
                                  }}
                                  className="w-24 bg-white border border-slate-200 rounded-md px-2 py-1 text-right text-slate-800 focus:outline-none font-bold font-mono text-xs focus:border-emerald-500"
                                  required
                                />
                              </div>
                            </td>
                          </tr>
                        ))}
                        <tr className="border-t-2 border-slate-200 text-slate-900 font-bold bg-slate-100/50">
                          <td className="py-2.5 pl-2 font-bold" colSpan={2}>Total Sum</td>
                          <td className="py-2.5 pr-2 text-right font-mono font-bold text-slate-900">
                            {extraPersonForm.currencyCode} {(parseFloat(extraPersonForm.amount) || 0).toFixed(2)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Payment Method</label>
                  <select
                    value={extraPersonForm.paymentMethod || 'Cash'}
                    onChange={(e) => setExtraPersonForm({ ...extraPersonForm, paymentMethod: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-bold text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Card">Card</option>
                    <option value="Online">Online / Bank Transfer</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Remarks</label>
                  <input
                    type="text"
                    placeholder="e.g. Extra bed for one person"
                    value={extraPersonForm.remarks}
                    onChange={(e) => setExtraPersonForm({...extraPersonForm, remarks: e.target.value})}
                    className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-medium text-slate-800 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowExtraPersonModal(false)} className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2 rounded-xl transition cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 rounded-xl transition cursor-pointer shadow-sm">
                  Add Extra Person
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Discount Modal */}
      {showDiscountModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 flex flex-col space-y-3.5">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Tag className="text-emerald-600" size={16} /> {isAdmin ? 'Apply Discount to Booking' : 'Request Discount Approval'}
              </h3>
              <button onClick={() => setShowDiscountModal(false)} className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-50 rounded-lg transition cursor-pointer">
                <X size={18} />
              </button>
            </div>

            {!isAdmin && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-[11px] text-amber-800 font-medium">
                🔒 <strong>Admin Approval Required:</strong> Your discount request will be submitted to the Admin for approval before applying to the final bill.
              </div>
            )}
            
            <form onSubmit={async (e) => {
              e.preventDefault();
              if (!selectedReg || !associatedBooking) return;
              try {
                const discountVal = parseFloat(discountForm.amount || 0);
                if (discountVal <= 0) {
                  alert('Please enter a positive discount amount.');
                  return;
                }

                if (isAdmin) {
                  // Direct Admin Application
                  let suffixIndex = 1;
                  let newBNum = `${associatedBooking.bookingNumber}/DISC`;
                  while (bookings.some(b => b.bookingNumber && b.bookingNumber.trim().toLowerCase() === newBNum.toLowerCase())) {
                    suffixIndex++;
                    newBNum = `${associatedBooking.bookingNumber}/DISC-${suffixIndex}`;
                  }

                  const payload = {
                    guestRegistrationId: selectedReg.id,
                    bookingNumber: newBNum,
                    roomNumber: associatedBooking.roomNumber || 'Discount',
                    roomType: associatedBooking.roomType || 'Discount',
                    bookingType: 'Direct',
                    boardBasis: 'Room Only',
                    remarks: discountForm.remarks || 'Discount adjustment',
                    amount: -discountVal, // negative deduction
                    totalAmount: -discountVal,
                    currency: discountForm.currencyCode,
                    currencyCode: discountForm.currencyCode,
                    checkInDate: associatedBooking?.checkInDate || selectedReg?.checkInDate || new Date().toISOString().split('T')[0],
                    checkOutDate: associatedBooking?.checkOutDate || selectedReg?.checkOutDate || new Date(Date.now() + 86400000).toISOString().split('T')[0],
                    numberOfNights: 1,
                    status: 'Confirmed',
                    propertyId: 2
                  };
                  
                  const response = await fetch(`${API_BASE}/bookings/create-extra`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                  });
                  
                  if (!response.ok) {
                    const errorText = await response.text();
                    throw new Error(errorText || 'Failed to apply discount');
                  }
                  
                  setShowDiscountModal(false);
                  setDiscountForm({ amount: '', currencyCode: 'USD', remarks: '' });
                  fetchRegistrations();
                  await showAlert({
                    title: 'Discount Applied',
                    message: 'Discount applied successfully to booking!',
                    type: 'success'
                  });
                } else {
                  // Front Office staff request -> Send to backend database for Admin Approval
                  const discountPayload = {
                    bookingId: associatedBooking?.id || null,
                    guestRegistrationId: selectedReg?.id || null,
                    bookingRef: associatedBooking?.bookingNumber || selectedReg?.bookingNumber || selectedReg?.passportNumber || 'N/A',
                    guestName: selectedReg?.guestName || associatedBooking?.guestName || 'Guest',
                    totalAmount: associatedBooking?.totalAmount || selectedReg?.totalAmount || 0,
                    requestedDiscount: `${discountForm.currencyCode} ${discountVal.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
                    discountAmount: discountVal,
                    currency: discountForm.currencyCode,
                    reason: discountForm.remarks || 'Front Office guest discount request',
                    requestedBy: user?.username || user?.name || 'Front Office',
                    propertyId: 2
                  };

                  const response = await fetch(`${API_BASE}/discount-requests`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(discountPayload)
                  });

                  if (!response.ok) {
                    const errData = await response.json().catch(() => ({}));
                    throw new Error(errData.message || 'Failed to submit discount request to server');
                  }

                  setShowDiscountModal(false);
                  setDiscountForm({ amount: '', currencyCode: 'USD', remarks: '' });
                  fetchRegistrations();
                  await showAlert({
                    title: 'Discount Request Submitted',
                    message: 'Discount approval request sent to Admin successfully! The discount will be applied to the final bill once approved.',
                    type: 'info'
                  });
                }
              } catch(err) {
                await showAlert({
                  title: 'Action Failed',
                  message: err.message,
                  type: 'danger'
                });
              }
            }} className="space-y-3.5 text-xs">
              
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Discount Amount</label>
                <div className="flex gap-1">
                  <select
                    value={discountForm.currencyCode}
                    onChange={(e) => setDiscountForm(prev => ({ ...prev, currencyCode: e.target.value }))}
                    className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 font-bold text-slate-700 focus:outline-none cursor-pointer"
                  >
                    <option value="USD">USD</option>
                    <option value="LKR">LKR</option>
                    <option value="EUR">EUR</option>
                    <option value="AUD">AUD</option>
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={discountForm.amount}
                    onChange={(e) => setDiscountForm(prev => ({ ...prev, amount: e.target.value }))}
                    className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-bold font-mono text-slate-900 focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Reason / Remarks</label>
                <input
                  type="text"
                  placeholder="e.g. Loyalty discount, Long stay discount"
                  value={discountForm.remarks}
                  onChange={(e) => setDiscountForm(prev => ({ ...prev, remarks: e.target.value }))}
                  className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 font-medium text-slate-800 focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={() => setShowDiscountModal(false)} className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-4 py-2 rounded-xl transition cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 rounded-xl transition cursor-pointer shadow-sm">
                  {isAdmin ? 'Apply Discount' : 'Submit for Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bank Slip Preview Modal */}
      {selectedSlipPreview && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-100 w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <FileText size={16} className="text-emerald-400" />
                  Bank Payment Slip Preview
                </h3>
                <p className="text-[10px] text-slate-400">
                  {selectedSlipPreview.paymentType} • Paid Date: {selectedSlipPreview.paidDate}
                </p>
              </div>
              <button 
                type="button" 
                onClick={() => setSelectedSlipPreview(null)} 
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 flex flex-col items-center justify-center bg-slate-100">
              {selectedSlipPreview.slipUrl?.startsWith('data:application/pdf') ? (
                <iframe 
                  src={selectedSlipPreview.slipUrl} 
                  title="Bank Slip PDF" 
                  className="w-full h-[60vh] border rounded-lg"
                />
              ) : (
                <img 
                  src={selectedSlipPreview.slipUrl} 
                  alt="Bank Slip Preview" 
                  className="max-h-[65vh] w-auto max-w-full object-contain rounded-lg shadow-md"
                />
              )}
            </div>
            <div className="p-3 bg-white border-t border-slate-200 flex justify-between items-center text-xs">
              <span className="text-slate-500 font-semibold truncate max-w-xs">
                {selectedSlipPreview.fileName || 'Payment Slip'}
              </span>
              <div className="flex gap-2">
                <a
                  href={selectedSlipPreview.slipUrl}
                  download={selectedSlipPreview.fileName || 'bank_slip'}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg text-xs flex items-center gap-1.5 transition"
                >
                  <FileDown size={13} /> Download
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedSlipPreview(null)}
                  className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-3 py-1.5 rounded-lg text-xs transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Request Charge Deletion Modal */}
      {chargeDeleteModal.open && chargeDeleteModal.booking && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 space-y-4 border border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">
                {user?.role === 'ADMIN' ? 'Delete Extra Charge (Admin)' : 'Request Charge Deletion'}
              </h3>
              <button
                type="button"
                onClick={() => setChargeDeleteModal({ open: false, booking: null, reason: '', submitting: false })}
                className="text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1 border border-slate-200">
              <p><span className="font-bold text-slate-600">Ref:</span> <span className="font-mono font-bold text-slate-800">{chargeDeleteModal.booking.bookingNumber}</span></p>
              <p><span className="font-bold text-slate-600">Amount:</span> <span className="font-bold text-emerald-700">{chargeDeleteModal.booking.currency || 'USD'} {parseFloat(chargeDeleteModal.booking.totalAmount || 0).toFixed(2)}</span></p>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                Reason for Deletion {user?.role !== 'ADMIN' && <span className="text-rose-500">*</span>}
              </label>
              <textarea
                rows={3}
                value={chargeDeleteModal.reason}
                onChange={(e) => setChargeDeleteModal(prev => ({ ...prev, reason: e.target.value }))}
                placeholder="Enter reason for removing this charge..."
                className="w-full border border-slate-300 rounded-xl p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setChargeDeleteModal({ open: false, booking: null, reason: '', submitting: false })}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={chargeDeleteModal.submitting}
                onClick={async () => {
                  if (user?.role !== 'ADMIN' && !chargeDeleteModal.reason.trim()) {
                    toast.error('Please enter a reason for deletion.');
                    return;
                  }
                  setChargeDeleteModal(prev => ({ ...prev, submitting: true }));
                  try {
                    const res = await fetch(`${API_BASE}/charges/${chargeDeleteModal.booking.id}/delete-request`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        role: user?.role || 'FRONT_OFFICER',
                        requestedBy: user?.username || 'Staff',
                        reason: chargeDeleteModal.reason.trim()
                      })
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) throw new Error(data.message || 'Failed to submit deletion request');
                    toast.success(data.message || 'Submitted successfully');
                    setChargeDeleteModal({ open: false, booking: null, reason: '', submitting: false });
                    fetchPendingChargeDeletions();
                  } catch (err) {
                    toast.error(err.message);
                    setChargeDeleteModal(prev => ({ ...prev, submitting: false }));
                  }
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {chargeDeleteModal.submitting ? 'Submitting...' : (user?.role === 'ADMIN' ? 'Delete Now' : 'Submit Request')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Staff Delete Request Modal */}
      {deleteRequestModal.isOpen && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-100 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-rose-50 border border-rose-100 text-rose-600">
                  <Trash2 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">Request Deletion</h3>
                  <p className="text-[11px] text-slate-400 font-medium">Send deletion request to Admin for approval</p>
                </div>
              </div>
              <button
                onClick={() => setDeleteRequestModal(prev => ({ ...prev, isOpen: false }))}
                className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-50 rounded-lg transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-1">
              <p className="text-slate-500 font-medium">
                Guest: <span className="font-bold text-slate-800">{deleteRequestModal.guestName}</span>
              </p>
              <p className="text-slate-500 font-medium">
                Registration Ref: <span className="font-mono font-bold text-slate-800">{deleteRequestModal.bookingRef}</span>
              </p>
            </div>

            <form onSubmit={handleSubmitDeleteRequest} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Reason for Deletion <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  value={deleteRequestModal.reason}
                  onChange={(e) => setDeleteRequestModal(prev => ({ ...prev, reason: e.target.value }))}
                  placeholder="e.g. Guest cancelled booking, duplicate registration, incorrect dates..."
                  className="w-full p-3 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-rose-500 focus:ring-1 focus:ring-rose-500 placeholder-slate-400"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDeleteRequestModal(prev => ({ ...prev, isOpen: false }))}
                  className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleteRequestModal.submitting}
                  className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl transition flex items-center gap-1.5 shadow-sm shadow-rose-500/20 cursor-pointer"
                >
                  {deleteRequestModal.submitting ? 'Submitting...' : 'Send Request to Admin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print-only layout */}
      <div className="print-only">
        {showReceiptModal && (
          <AdvanceReceiptPrint
            ref={receiptRef}
            receiptData={receiptData}
            selectedPaymentForReceipt={selectedPaymentForReceipt}
            selectedReg={selectedReg}
            associatedBooking={bookings.find(b => b.id === selectedPaymentForReceipt.bookingId) || associatedBooking}
            payments={advancePayments}
            bookings={bookings}
            forceLkr={forceReceiptLkr}
          />
        )}
      </div>
    </div>
  );
};

export default Registrations;
