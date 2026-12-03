import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Check, X, Send, CreditCard, ChevronDown, ChevronUp, Layers, FileText, 
  DollarSign, Calendar, User, Search, RefreshCw, AlertCircle, Sparkles, CheckCircle2,
  Clock, ArrowUpRight, BedDouble, Tag, ShieldCheck, Receipt, Printer, Download, Eye
} from 'lucide-react';
import AdvanceReceiptPrint from '../components/AdvanceReceiptPrint';

const API_BASE = import.meta.env.VITE_API_BASE_URL || `http://${window.location.hostname}:8080/api`;

const formatPaymentTimestamp = (rawCreatedAt, paymentDate) => {
  if (!rawCreatedAt && !paymentDate) return '-';
  if (!rawCreatedAt) return paymentDate;

  try {
    let dateObj;
    if (typeof rawCreatedAt === 'string') {
      const normalizedStr = rawCreatedAt.endsWith('Z') || rawCreatedAt.includes('+') 
        ? rawCreatedAt 
        : `${rawCreatedAt}+05:30`;
      dateObj = new Date(normalizedStr);
    } else {
      dateObj = new Date(rawCreatedAt);
    }

    if (isNaN(dateObj.getTime())) {
      return paymentDate || String(rawCreatedAt);
    }

    const dateFormatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Colombo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(dateObj);

    const timeFormatted = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Colombo',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(dateObj);

    return `${dateFormatted} ${timeFormatted}`;
  } catch (err) {
    return paymentDate || String(rawCreatedAt);
  }
};

const Handover = () => {
  const { user, currentProperty } = useAuth();
  const isFrontOfficer = user?.role === 'FRONT_OFFICER';
  const isAccountant = user?.role === 'ACCOUNTANT';
  const isAdmin = user?.role === 'ADMIN';

  const propId = currentProperty?.id || 1;

  // State
  const [activeTab, setActiveTab] = useState('PENDING'); // 'PENDING' | 'HISTORY'
  const [historyFilter, setHistoryFilter] = useState('ALL'); // 'ALL' | 'ACCEPTED' | 'REJECTED'
  const [payments, setPayments] = useState([]);
  const [allPayments, setAllPayments] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [selectedBookingRefs, setSelectedBookingRefs] = useState([]);
  const [expandedCards, setExpandedCards] = useState(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  // Invoice / Receipt Preview Modal State
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [receiptData, setReceiptData] = useState(null);
  const [selectedPaymentForReceipt, setSelectedPaymentForReceipt] = useState(null);
  const [selectedRegForReceipt, setSelectedRegForReceipt] = useState(null);
  const [associatedBookingForReceipt, setAssociatedBookingForReceipt] = useState(null);
  const [selectedGroupPaymentsForReceipt, setSelectedGroupPaymentsForReceipt] = useState([]);
  const [forceReceiptLkr, setForceReceiptLkr] = useState(false);
  const receiptRef = React.useRef(null);

  // Open Invoice Helper for Handover Items
  const handleOpenInvoice = (p, group) => {
    const matchedBaseBooking = bookings.find(b => {
      const bNum = (b.bookingNumber || '').trim().toLowerCase();
      return bNum === group.bookingRef.toLowerCase() || bNum.startsWith(group.bookingRef.toLowerCase() + '/');
    });

    const regId = matchedBaseBooking?.guestRegistrationId || p.guestRegistrationId;
    const matchedReg = registrations.find(r => {
      if (regId && r.id === regId) return true;
      const cleanRef = group.bookingRef.replace(/^SV-?/i, '').toLowerCase();
      const cleanPass = (r.passportNumber || '').replace(/^SV-?/i, '').toLowerCase();
      if (cleanPass && cleanPass === cleanRef) return true;
      if (group.guestName && r.guestName && r.guestName.trim().toLowerCase() === group.guestName.trim().toLowerCase()) return true;
      if (matchedBaseBooking?.guestName && r.guestName && r.guestName.trim().toLowerCase() === matchedBaseBooking.guestName.trim().toLowerCase()) return true;
      return false;
    }) || {
      id: regId || Date.now(),
      guestName: group.guestName,
      roomNumber: group.roomNumbers,
      checkInDate: group.checkIn !== '-' ? group.checkIn : '',
      checkOutDate: group.checkOut !== '-' ? group.checkOut : '',
      currency: group.currency,
      country: 'Sri Lanka'
    };

    // Find specific sub-booking if this payment relates to Extra Night / Extra Person
    const subBooking = bookings.find(b => {
      if (p.bookingId && b.id === p.bookingId) return true;
      if (!b.bookingNumber) return false;
      const bNum = b.bookingNumber.trim().toUpperCase();
      const ref = (p.referenceNumber || p.receiptNumber || '').trim().toUpperCase();
      return bNum === ref || (ref && ref.includes(bNum));
    }) || matchedBaseBooking || {
      id: p.bookingId || Date.now(),
      bookingNumber: group.bookingRef,
      roomNumber: group.roomNumbers,
      roomType: 'Deluxe Room',
      currency: group.currency || 'USD',
      totalAmount: group.grossBillValue || group.netPayable || 0,
      checkInDate: group.checkIn !== '-' ? group.checkIn : (matchedReg.checkInDate || ''),
      checkOutDate: group.checkOut !== '-' ? group.checkOut : (matchedReg.checkOutDate || '')
    };

    const ref = (p.referenceNumber || p.receiptNumber || p.bookingRef || '').toUpperCase();
    const rem = (p.remarks || '').toUpperCase();
    const isAdvanceTagged = rem.includes('ADVANCE') || rem.includes('ADANVE') || p.paymentType === 'ADVANCE' || Boolean(p.isAdvancePayment);
    const isFinalPayment = !isAdvanceTagged && (p.paymentType === 'FINAL' || rem.includes('FINAL') || rem.includes('SETTLEMENT'));
    const isExtraNight = ref.includes('/1N') || ref.includes('/EN') || rem.includes('EXTRA NIGHT');
    const isExtraPerson = ref.includes('/1P') || rem.includes('ONE PERSON') || rem.includes('EXTRA PERSON');

    const paymentType = isFinalPayment ? 'FINAL' : isExtraNight ? 'EXTRA_NIGHT' : isExtraPerson ? 'EXTRA_PERSON' : 'ADVANCE';

    const normalizedPayment = {
      ...p,
      paymentType,
      amount: parseFloat(p.amount || p.amountInCurrency || 0),
      amountLkr: parseFloat(p.amountLkr || p.convertedAmountLkr || 0),
      currencyCode: p.currencyCode || p.currency || group.currency || 'USD',
      exchangeRate: p.exchangeRate || 335,
      receiptNumber: p.receiptNumber || p.referenceNumber || `${String((p.paymentDate || p.createdAt ? new Date(p.paymentDate || p.createdAt) : new Date()).getMonth() + 1).padStart(2, '0')}-${String(p.id).slice(-3).padStart(3, '0')}`,
      paymentDate: p.paymentDate || (p.createdAt ? p.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
      paymentMethod: p.paymentMethod || 'Cash'
    };

    setSelectedPaymentForReceipt(normalizedPayment);
    setSelectedRegForReceipt(matchedReg);
    setAssociatedBookingForReceipt(subBooking);
    setSelectedGroupPaymentsForReceipt(group.payments || [normalizedPayment]);
    setReceiptData({
      id: p.id,
      receiptNumber: normalizedPayment.receiptNumber,
      paymentId: p.id,
      paymentType,
      generatedAt: p.createdAt || normalizedPayment.paymentDate,
      generatedBy: p.createdBy || (isFrontOfficer ? 'Front Office' : 'Finance / Accounts'),
      guestName: matchedReg.guestName || group.guestName,
      bookingRef: subBooking.bookingNumber || group.bookingRef,
      roomNumber: subBooking.roomNumber || group.roomNumbers,
      totalAmount: parseFloat(subBooking.totalAmount || group.baseRoomPrice || 0),
      bookingCurrency: normalizedPayment.currencyCode
    });

    setShowReceiptModal(true);
  };

  // Fetch all required data
  const fetchData = async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setSelectedBookingRefs([]);
    }
    try {
      let endpoint;
      if (activeTab === 'HISTORY') {
        endpoint = `${API_BASE}/billing/accountant/history?propertyId=${propId}${historyFilter !== 'ALL' ? `&status=${historyFilter}` : ''}`;
      } else {
        endpoint = isFrontOfficer 
          ? `${API_BASE}/billing/accountant/fo-pending?propertyId=${propId}` 
          : `${API_BASE}/billing/accountant/pending?propertyId=${propId}`;
      }
        
      const [payRes, allPayRes, bookRes, regRes] = await Promise.all([
        fetch(endpoint),
        fetch(`${API_BASE}/payments`),
        fetch(`${API_BASE}/bookings?propertyId=${propId}`),
        fetch(`${API_BASE}/guest-registrations?propertyId=${propId}&size=1000&role=ADMIN`)
      ]);

      if (payRes.ok) {
        const payData = await payRes.json();
        setPayments(payData || []);
      } else {
        setPayments([]);
      }

      if (allPayRes.ok) {
        const allPayData = await allPayRes.json();
        setAllPayments(allPayData || []);
      } else {
        setAllPayments([]);
      }

      if (bookRes.ok) {
        const bookData = await bookRes.json();
        setBookings(bookData || []);
      }

      if (regRes.ok) {
        const regData = await regRes.json();
        setRegistrations(regData?.content || regData || []);
      }
    } catch (err) {
      console.error('Error fetching handover data:', err);
      setPayments([]);
      setAllPayments([]);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchData();

    // Pure WebSocket Real-Time synchronization (No timer/interval polling)
    let wsUrl;
    try {
      if (API_BASE.startsWith('http')) {
        const url = new URL(API_BASE);
        const protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
        wsUrl = `${protocol}//${url.host}/ws/registrations`;
      } else {
        wsUrl = `ws://${window.location.hostname}:8080/ws/registrations`;
      }
    } catch (e) {
      wsUrl = `ws://${window.location.hostname}:8080/ws/registrations`;
    }

    let ws;
    try {
      ws = new WebSocket(wsUrl);
      ws.onmessage = () => {
        fetchData(true); // Silent live sync upon event without disrupting UI
      };
    } catch (e) {
      console.warn('WebSocket connection failed for Handover', e);
    }

    return () => {
      if (ws) ws.close();
    };
  }, [user?.role, activeTab, historyFilter, currentProperty]);

  // Consolidated Grouping Logic per Booking
  const consolidatedBookings = React.useMemo(() => {
    const groups = {};

    payments.forEach(p => {
      let rawRef = p.bookingRef || '';
      let baseRef = rawRef;
      if (rawRef.includes('/')) {
        baseRef = rawRef.split('/')[0].trim();
      }
      if (!baseRef && p.guestRegistrationId) {
        const foundB = bookings.find(b => b.guestRegistrationId === p.guestRegistrationId && b.bookingNumber && !b.bookingNumber.includes('/'));
        if (foundB) baseRef = foundB.bookingNumber.trim();
      }
      if (!baseRef) {
        baseRef = `NO-REF-${p.id}`;
      }

      if (!groups[baseRef]) {
        const matchedBaseBooking = bookings.find(b => {
          const bNum = (b.bookingNumber || '').trim().toLowerCase();
          return bNum === baseRef.toLowerCase() || bNum.startsWith(baseRef.toLowerCase() + '/');
        });

        const regId = matchedBaseBooking?.guestRegistrationId || p.guestRegistrationId;
        const matchedReg = registrations.find(r => {
          if (regId && r.id === regId) return true;
          const cleanRef = baseRef.replace(/^SV-?/i, '').toLowerCase();
          const cleanPass = (r.passportNumber || '').replace(/^SV-?/i, '').toLowerCase();
          if (cleanPass && cleanPass === cleanRef) return true;
          if (p.guestName && r.guestName && r.guestName.trim().toLowerCase() === p.guestName.trim().toLowerCase()) return true;
          if (matchedBaseBooking?.guestName && r.guestName && r.guestName.trim().toLowerCase() === matchedBaseBooking.guestName.trim().toLowerCase()) return true;
          return false;
        }) || {};

        const relatedBookings = bookings.filter(b => {
          if (!b.bookingNumber) return false;
          const bNum = b.bookingNumber.trim().toLowerCase();
          const targetBase = baseRef.toLowerCase();
          return bNum === targetBase || bNum.startsWith(targetBase + '/') || (regId && b.guestRegistrationId === regId);
        });

        const roomNumbers = matchedBaseBooking?.roomNumber || matchedReg?.roomNumber || '-';
        const guestName = p.guestName || matchedReg?.guestName || matchedBaseBooking?.guestName || 'Guest';
        const checkIn = (matchedBaseBooking?.checkInDate && matchedBaseBooking.checkInDate !== '-') ? matchedBaseBooking.checkInDate : (matchedReg?.checkInDate || '-');
        const checkOut = (matchedBaseBooking?.checkOutDate && matchedBaseBooking.checkOutDate !== '-') ? matchedBaseBooking.checkOutDate : (matchedReg?.checkOutDate || '-');
        const currency = matchedBaseBooking?.currency || p.currencyCode || p.currency || 'USD';

        let baseRoomPrice = 0;
        let extraNightsPrice = 0;
        let extraPersonsPrice = 0;
        let otherChargesPrice = 0;
        let otherChargesRemarks = '';
        let discountVal = 0;
        let discountRemarks = '';

        relatedBookings.forEach(b => {
          const num = b.bookingNumber || '';
          const amt = parseFloat(b.totalAmount || b.amount || 0);

          if (num.includes('/EN') || num.includes('/1N')) {
            extraNightsPrice += Math.abs(amt);
          } else if (num.includes('/1P')) {
            extraPersonsPrice += Math.abs(amt);
          } else if (num.includes('/DISC') || amt < 0) {
            discountVal += Math.abs(amt);
            if (b.remarks) discountRemarks = b.remarks;
          } else if (!num.includes('/')) {
            baseRoomPrice += amt;
          }
        });

        if (baseRoomPrice === 0 && matchedBaseBooking) {
          baseRoomPrice = parseFloat(matchedBaseBooking.totalAmount || matchedBaseBooking.amount || 0);
        }

        if (matchedBaseBooking?.otherCharges) {
          otherChargesPrice = parseFloat(matchedBaseBooking.otherCharges || 0);
          otherChargesRemarks = matchedBaseBooking.otherChargesRemarks || '';
        }

        groups[baseRef] = {
          bookingRef: baseRef,
          guestRegistrationId: regId || null,
          guestName,
          roomNumbers,
          checkIn,
          checkOut,
          currency,
          baseRoomPrice,
          extraNightsPrice,
          extraPersonsPrice,
          otherChargesPrice,
          otherChargesRemarks,
          discountVal,
          discountRemarks,
          payments: [],
          exchangeRate: p.exchangeRate || 1.0,
          status: p.accountantTransferStatus || 'NONE',
          rejectionReasons: [],
          paymentMethods: new Set(),
          date: p.paymentDate || p.date || '',
          sentToAccountantAt: p.sentToAccountantAt || null,
          acceptedByAccountantAt: p.acceptedByAccountantAt || null
        };
      }

      groups[baseRef].payments.push(p);
      if (p.sentToAccountantAt && (!groups[baseRef].sentToAccountantAt || p.sentToAccountantAt > groups[baseRef].sentToAccountantAt)) {
        groups[baseRef].sentToAccountantAt = p.sentToAccountantAt;
      }
      if (p.acceptedByAccountantAt && (!groups[baseRef].acceptedByAccountantAt || p.acceptedByAccountantAt > groups[baseRef].acceptedByAccountantAt)) {
        groups[baseRef].acceptedByAccountantAt = p.acceptedByAccountantAt;
      }
      if (p.paymentMethod || p.method) {
        groups[baseRef].paymentMethods.add(p.paymentMethod || p.method);
      }
      if (p.exchangeRate && p.exchangeRate > 1) {
        groups[baseRef].exchangeRate = p.exchangeRate;
      }
      const pDate = p.paymentDate || p.date;
      if (pDate && (!groups[baseRef].date || pDate > groups[baseRef].date)) {
        groups[baseRef].date = pDate;
      }

      if (p.accountantTransferStatus === 'REJECTED') {
        groups[baseRef].status = 'REJECTED';
      } else if (p.accountantTransferStatus === 'PENDING' && groups[baseRef].status !== 'REJECTED') {
        groups[baseRef].status = 'PENDING';
      } else if (p.accountantTransferStatus === 'ACCEPTED' && groups[baseRef].status === 'NONE') {
        groups[baseRef].status = 'ACCEPTED';
      }

      if (p.accountantTransferStatus === 'REJECTED' && p.remarks) {
        const cleanReason = p.remarks.startsWith('Rejected: ') ? p.remarks.substring(10) : p.remarks;
        if (!groups[baseRef].rejectionReasons.includes(cleanReason)) {
          groups[baseRef].rejectionReasons.push(cleanReason);
        }
      }
    });

    return Object.values(groups).map(g => {
      const bookingCurr = (g.currency || 'USD').toUpperCase();

      let advancePaid = 0;
      let extraNightsPaid = 0;
      let extraPersonsPaid = 0;
      let finalPaid = 0;
      let totalBankCharges = 0;
      let totalPaidInCurrency = 0;
      let totalLkrEquivalent = 0;

      // Track individual payment currencies for detailed card badges
      let advancePaidOrig = { amount: 0, currency: '' };
      let finalPaidOrig = { amount: 0, currency: '' };

      // All payments for this booking across all statuses (to accurately know historical advance, settlement, extra payments)
      const allRelatedPayments = allPayments.length > 0 ? allPayments.filter(p => {
        const rawRef = p.bookingRef || p.referenceNumber || '';
        let base = rawRef;
        if (rawRef.includes('/')) base = rawRef.split('/')[0].trim();
        const targetBase = g.bookingRef.toLowerCase();
        if (base && base.toLowerCase() === targetBase) return true;
        if (rawRef && rawRef.toLowerCase().startsWith(targetBase)) return true;
        if (g.guestRegistrationId && p.guestRegistrationId && p.guestRegistrationId === g.guestRegistrationId) return true;
        if (p.bookingId && g.payments.some(gp => gp.bookingId === p.bookingId)) return true;
        if (p.guestRegistrationId && g.payments.some(gp => gp.guestRegistrationId === p.guestRegistrationId)) return true;
        return false;
      }) : g.payments;

      // Ensure all payments in g.payments are included in the pool
      const paymentPoolMap = new Map();
      allRelatedPayments.forEach(p => paymentPoolMap.set(p.id || `${p.bookingRef}-${p.amount}-${p.paymentDate}`, p));
      g.payments.forEach(p => paymentPoolMap.set(p.id || `${p.bookingRef}-${p.amount}-${p.paymentDate}`, p));
      const fullPaymentsPool = Array.from(paymentPoolMap.values());

      fullPaymentsPool.forEach(p => {
        const pCurr = (p.currencyCode || p.currency || bookingCurr).toUpperCase();
        const pRawAmt = parseFloat(p.amount || p.amountInCurrency || 0);
        const pExRate = parseFloat(p.exchangeRate) || parseFloat(g.exchangeRate) || 1;
        
        // Exact LKR amount from record or converted
        const pLkr = parseFloat(p.amountLkr || p.convertedAmountLkr || (pCurr === 'LKR' ? pRawAmt : (pRawAmt * pExRate)));
        
        // Extract bank/card charges from payment remarks if present (e.g. [Bank Charges: 1350] or [Charges: 1350])
        const cardFeeMatch = p.remarks?.match(/\[(?:Bank )?Charges: ([\d.]+)\]/i);
        if (cardFeeMatch) {
          const rawFee = parseFloat(cardFeeMatch[1]) || 0;
          totalBankCharges += rawFee;
        }

        // Extract other charges from payment remarks if present (e.g. [Other Charges: 50])
        const otherChargesMatch = p.remarks?.match(/\[Other Charges: ([\d.]+)\]/i);
        let pOtherCharges = 0;
        if (otherChargesMatch) {
          const rawOther = parseFloat(otherChargesMatch[1]) || 0;
          pOtherCharges = rawOther;
          if (rawOther > 0) {
            g.otherChargesPrice = (g.otherChargesPrice || 0) + rawOther;
          }
        }

        // Net cash collected for this payment in booking currency
        let pNetPaidInBookingCurr = pRawAmt;
        if (pCurr !== bookingCurr) {
          if (bookingCurr === 'LKR') {
            pNetPaidInBookingCurr = pLkr;
          } else {
            const effectiveRate = pExRate > 0 ? pExRate : 1;
            pNetPaidInBookingCurr = pCurr === 'LKR' ? (pRawAmt / effectiveRate) : ((pRawAmt * pExRate) / effectiveRate);
          }
        }

        const ref = (p.referenceNumber || p.receiptNumber || p.bookingRef || '').toUpperCase();
        const rem = (p.remarks || '').toUpperCase();
        const isExtraNight = ref.includes('/1N') || ref.includes('/EN') || rem.includes('EXTRA NIGHT');
        const isExtraPerson = ref.includes('/1P') || rem.includes('ONE PERSON') || rem.includes('EXTRA PERSON');
        const isAdvanceTagged = rem.includes('ADVANCE') || rem.includes('ADANVE') || p.paymentType === 'ADVANCE' || Boolean(p.isAdvancePayment);
        const isFinal = !isAdvanceTagged && (p.paymentType === 'FINAL' || rem.includes('FINAL') || rem.includes('SETTLEMENT'));

        if (isExtraNight) {
          extraNightsPaid += pNetPaidInBookingCurr;
        } else if (isExtraPerson) {
          extraPersonsPaid += pNetPaidInBookingCurr;
        } else if (isFinal) {
          finalPaid += pNetPaidInBookingCurr;
          finalPaidOrig = { amount: pRawAmt, currency: pCurr };
        } else {
          advancePaid += pNetPaidInBookingCurr;
          advancePaidOrig = { amount: pRawAmt, currency: pCurr };
        }
      });

      // Compute Total Handover LKR strictly from the current handover batch (g.payments)
      g.payments.forEach(p => {
        const pCurr = (p.currencyCode || p.currency || bookingCurr).toUpperCase();
        const pRawAmt = parseFloat(p.amount || p.amountInCurrency || 0);
        const pExRate = parseFloat(p.exchangeRate) || parseFloat(g.exchangeRate) || 1;
        const pLkr = parseFloat(p.amountLkr || p.convertedAmountLkr || (pCurr === 'LKR' ? pRawAmt : (pRawAmt * pExRate)));
        
        let pAmtInBookingCurr = pRawAmt;
        if (pCurr !== bookingCurr) {
          if (bookingCurr === 'LKR') {
            pAmtInBookingCurr = pLkr;
          } else {
            const effectiveRate = pExRate > 0 ? pExRate : 1;
            pAmtInBookingCurr = pCurr === 'LKR' ? (pRawAmt / effectiveRate) : ((pRawAmt * pExRate) / effectiveRate);
          }
        }
        totalPaidInCurrency += pAmtInBookingCurr;
        totalLkrEquivalent += pLkr;
      });

      const extrasSubtotal = g.extraNightsPrice + g.extraPersonsPrice;
      const baseGrossTotal = g.baseRoomPrice;
      const grossBillValue = g.baseRoomPrice; // Keep base gross intact
      const totalDeductions = (g.discountVal || 0) + (g.otherChargesPrice || 0);
      const netPayable = Math.max(0, baseGrossTotal - totalDeductions);
      const baseNetPayable = netPayable;
      
      const extraNightDue = Math.max(0, g.extraNightsPrice - extraNightsPaid);
      const extraPersonDue = Math.max(0, g.extraPersonsPrice - extraPersonsPaid);
      const baseDue = Math.max(0, baseNetPayable - (advancePaid + finalPaid));
      const remainingBalance = baseDue + extraNightDue + extraPersonDue;

      return {
        ...g,
        extrasSubtotal,
        baseGrossTotal,
        baseNetPayable,
        extraNightDue,
        extraPersonDue,
        grossBillValue,
        netPayable,
        advancePaid,
        advancePaidOrig,
        extraNightsPaid,
        extraPersonsPaid,
        finalPaid,
        finalPaidOrig,
        totalBankCharges,
        totalPaidInCurrency,
        totalLkrEquivalent,
        remainingBalance
      };
    });
  }, [payments, allPayments, bookings, registrations]);

  // Filter based on search query
  const filteredBookings = React.useMemo(() => {
    if (!searchTerm.trim()) return consolidatedBookings;
    const q = searchTerm.toLowerCase();
    return consolidatedBookings.filter(b => 
      b.bookingRef.toLowerCase().includes(q) ||
      b.guestName.toLowerCase().includes(q) ||
      b.roomNumbers.toLowerCase().includes(q) ||
      b.payments.some(p => (p.receiptNumber || '').toLowerCase().includes(q) || (p.referenceNumber || '').toLowerCase().includes(q))
    );
  }, [consolidatedBookings, searchTerm]);

  // Multi-select helpers
  const actionableBookings = React.useMemo(() => {
    if (isFrontOfficer) {
      // Front Officer can only select items that are NOT pending (i.e. 'NONE' or 'REJECTED')
      return filteredBookings.filter(b => b.status !== 'PENDING');
    }
    // Accountant can select all pending items to approve/reject
    return filteredBookings;
  }, [filteredBookings, isFrontOfficer]);

  const allPaymentIdsSelected = React.useMemo(() => {
    const ids = [];
    filteredBookings
      .filter(b => selectedBookingRefs.includes(b.bookingRef))
      .forEach(b => {
        b.payments.forEach(p => {
          if (p.id) ids.push(p.id);
        });
      });
    return ids;
  }, [filteredBookings, selectedBookingRefs]);

  const toggleSelectAll = () => {
    if (selectedBookingRefs.length === actionableBookings.length && actionableBookings.length > 0) {
      setSelectedBookingRefs([]);
    } else {
      setSelectedBookingRefs(actionableBookings.map(b => b.bookingRef));
    }
  };

  const toggleSelectBooking = (ref) => {
    const targetBooking = filteredBookings.find(b => b.bookingRef === ref);
    if (isFrontOfficer && targetBooking?.status === 'PENDING') {
      return; // Prevent selecting already pending handovers
    }
    setSelectedBookingRefs(prev => 
      prev.includes(ref) ? prev.filter(r => r !== ref) : [...prev, ref]
    );
  };

  const toggleExpandCard = (ref) => {
    setExpandedCards(prev => {
      const next = new Set(prev);
      if (next.has(ref)) next.delete(ref);
      else next.add(ref);
      return next;
    });
  };

  // Handover Action: Send to Accountant
  const handleSendToAccountant = async () => {
    if (allPaymentIdsSelected.length === 0) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/billing/accountant/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceIds: allPaymentIdsSelected })
      });
      if (response.ok) {
        setMessage(`Successfully sent ${selectedBookingRefs.length} guest handover(s) to the Accountant.`);
        setSelectedBookingRefs([]);
        fetchData();
      } else {
        setMessage('Failed to send batch handover.');
      }
    } catch (err) {
      console.error(err);
      setMessage('Error submitting batch handover to accountant.');
    } finally {
      setLoading(false);
    }
  };

  // Handover Action: Accept by Accountant
  const handleAcceptTransactions = async () => {
    if (allPaymentIdsSelected.length === 0) return;
    setLoading(true);
    try {
      const response = await fetch(`${API_BASE}/billing/accountant/accept`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceIds: allPaymentIdsSelected })
      });
      if (response.ok) {
        setMessage(`Successfully approved ${selectedBookingRefs.length} guest handover(s).`);
        setSelectedBookingRefs([]);
        fetchData();
      } else {
        setMessage('Failed to accept batch handover.');
      }
    } catch (err) {
      console.error(err);
      setMessage('Error approving batch handover.');
    } finally {
      setLoading(false);
    }
  };

  // Handover Action: Reject by Accountant
  const handleRejectTransactions = async () => {
    if (allPaymentIdsSelected.length === 0) return;
    if (!rejectionReason.trim()) {
      alert('Please enter a rejection reason.');
      return;
    }
    
    setLoading(true);
    const reasonToSend = rejectionReason;
    setShowRejectModal(false);
    setRejectionReason('');
    
    try {
      const response = await fetch(`${API_BASE}/billing/accountant/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceIds: allPaymentIdsSelected, reason: reasonToSend })
      });
      if (response.ok) {
        setMessage(`Rejected ${selectedBookingRefs.length} handover(s) with feedback to Front Office.`);
        setSelectedBookingRefs([]);
        fetchData();
      } else {
        setMessage('Failed to reject transactions.');
      }
    } catch (err) {
      console.error(err);
      setMessage('Error rejecting transactions.');
    } finally {
      setLoading(false);
    }
  };

  // Calculate selected total LKR for banner
  const selectedTotalLkr = React.useMemo(() => {
    return filteredBookings
      .filter(b => selectedBookingRefs.includes(b.bookingRef))
      .reduce((sum, b) => sum + b.totalLkrEquivalent, 0);
  }, [filteredBookings, selectedBookingRefs]);

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <Layers className="text-emerald-600" size={22} />
            {isFrontOfficer ? 'Cash & Payment Handover to Accountant' : 'Accountant Payment Verification & Acceptance'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isFrontOfficer 
              ? 'Consolidated guest billing settlements ready for verification and transfer to Accountant.' 
              : 'Review settled guest bills, examine advance & extra slips, and reconcile daily handovers.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={15} />
            <input 
              type="text"
              placeholder="Search booking ref, guest..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-500 w-56 font-medium shadow-2xs"
            />
          </div>
          <button 
            onClick={fetchData}
            disabled={loading}
            className="p-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl transition cursor-pointer shadow-2xs"
            title="Refresh Data"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin text-emerald-600' : ''} />
          </button>
        </div>
      </div>

      {/* Status / Notice Message */}
      {message && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs font-bold text-emerald-900 shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600" />
            <span>{message}</span>
          </div>
          <button onClick={() => setMessage('')} className="text-emerald-700 hover:text-emerald-950 cursor-pointer font-bold">✕</button>
        </div>
      )}

      {/* Primary Tab Switcher (Pending Verification vs Handover History) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('PENDING')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-2 ${
              activeTab === 'PENDING'
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/20'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <Clock size={15} />
            <span>{isFrontOfficer ? 'Ready for Handover' : 'Pending Verification'}</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
              activeTab === 'PENDING' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
            }`}>
              {activeTab === 'PENDING' ? filteredBookings.length : '•'}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('HISTORY')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-2 ${
              activeTab === 'HISTORY'
                ? 'bg-slate-900 text-white shadow-sm shadow-slate-900/20'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            <ShieldCheck size={15} />
            <span>Handover History (Accepted & Rejected)</span>
          </button>
        </div>

        {/* History Filter Sub-tabs */}
        {activeTab === 'HISTORY' && (
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200/60">
            <button
              onClick={() => setHistoryFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                historyFilter === 'ALL' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              All Records
            </button>
            <button
              onClick={() => setHistoryFilter('ACCEPTED')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
                historyFilter === 'ACCEPTED' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-emerald-700 hover:bg-emerald-50'
              }`}
            >
              <Check size={12} /> Accepted Only
            </button>
            <button
              onClick={() => setHistoryFilter('REJECTED')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
                historyFilter === 'REJECTED' ? 'bg-rose-600 text-white shadow-2xs' : 'text-rose-700 hover:bg-rose-50'
              }`}
            >
              <X size={12} /> Rejected Only
            </button>
          </div>
        )}
      </div>

      {/* Action Control Bar (Only for PENDING tab) */}
      {activeTab === 'PENDING' && (
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {actionableBookings.length > 0 ? (
              <label className="flex items-center gap-2.5 cursor-pointer select-none bg-slate-50 hover:bg-slate-100 px-3.5 py-2 rounded-xl border border-slate-200/80 transition">
                <input 
                  type="checkbox"
                  checked={actionableBookings.length > 0 && selectedBookingRefs.length === actionableBookings.length}
                  onChange={toggleSelectAll}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
                />
                <span className="text-xs font-bold text-slate-700">
                  Select All ({selectedBookingRefs.length} / {actionableBookings.length} {isFrontOfficer ? 'Ready' : 'Cards'})
                </span>
              </label>
            ) : (
              <div className="flex items-center gap-2 text-xs font-bold text-amber-800 bg-amber-50 px-3.5 py-2 rounded-xl border border-amber-200/70">
                <Clock size={14} className="text-amber-600 animate-pulse" />
                <span>All handovers are currently submitted and waiting for Accountant approval</span>
              </div>
            )}

            {selectedBookingRefs.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-bold">•</span>
                <span className="text-xs font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl">
                  Total Handover: LKR {selectedTotalLkr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            )}
          </div>

          {selectedBookingRefs.length > 0 && (
            <div className="flex items-center gap-2">
              {isAccountant && (
                <button
                  onClick={() => setShowRejectModal(true)}
                  className="bg-rose-600 hover:bg-rose-700 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition flex items-center gap-1.5 shadow-sm shadow-rose-600/10 cursor-pointer"
                >
                  <X size={15} /> Reject Selected ({selectedBookingRefs.length})
                </button>
              )}
              <button
                onClick={isFrontOfficer ? handleSendToAccountant : handleAcceptTransactions}
                disabled={loading}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-black py-2.5 px-5 rounded-xl text-xs transition flex items-center gap-2 shadow-md shadow-emerald-600/20 cursor-pointer disabled:opacity-50"
              >
                {isFrontOfficer ? <Send size={15} /> : <Check size={15} />}
                {isFrontOfficer 
                  ? `Send ${selectedBookingRefs.length} Booking(s) to Accountant` 
                  : `Approve & Reconcile ${selectedBookingRefs.length} Booking(s)`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* CONDITIONAL RENDER: HISTORY (Table View) vs PENDING (Card View) */}
      {activeTab === 'HISTORY' ? (
        <div className="space-y-4">
          {/* History KPI Metrics Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total History Records</p>
                <p className="text-xl font-black text-slate-900 mt-1">{filteredBookings.length}</p>
                <p className="text-[10px] font-bold text-slate-500 mt-0.5">Handover transactions</p>
              </div>
              <div className="p-3 bg-slate-100 rounded-xl text-slate-600">
                <Layers size={20} />
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-bold text-emerald-700 tracking-wider">Total Accepted Handover</p>
                <p className="text-xl font-black text-emerald-800 mt-1 font-mono">
                  LKR {filteredBookings.filter(b => b.status === 'ACCEPTED').reduce((s, b) => s + b.totalLkrEquivalent, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className="text-[10px] font-bold text-emerald-600 mt-0.5">
                  {filteredBookings.filter(b => b.status === 'ACCEPTED').length} Accepted Booking(s)
                </p>
              </div>
              <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                <CheckCircle2 size={20} />
              </div>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase font-bold text-rose-700 tracking-wider">Total Rejected Records</p>
                <p className="text-xl font-black text-rose-800 mt-1">
                  {filteredBookings.filter(b => b.status === 'REJECTED').length}
                </p>
                <p className="text-[10px] font-bold text-rose-500 mt-0.5">Returned with feedback to FO</p>
              </div>
              <div className="p-3 bg-rose-50 rounded-xl text-rose-600">
                <AlertCircle size={20} />
              </div>
            </div>
          </div>

          {/* Table Container */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-black uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-4 min-w-[210px] whitespace-nowrap"># / Booking & Room</th>
                    <th className="py-3.5 px-4 min-w-[140px] whitespace-nowrap">Guest Name</th>
                    <th className="py-3.5 px-4 min-w-[160px] whitespace-nowrap">Total Settled Amount</th>
                    <th className="py-3.5 px-4 min-w-[180px] whitespace-nowrap">Payment Breakdown</th>
                    <th className="py-3.5 px-4 min-w-[170px] whitespace-nowrap">FO Sent Time</th>
                    <th className="py-3.5 px-4 min-w-[190px] whitespace-nowrap">Accountant Action Time</th>
                    <th className="py-3.5 px-4 min-w-[120px] text-center whitespace-nowrap">Status</th>
                    <th className="py-3.5 px-4 min-w-[160px] text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                  {filteredBookings.map((b, idx) => {
                    const isExpanded = expandedCards.has(b.bookingRef);
                    const isAccepted = b.status === 'ACCEPTED';
                    const isRejected = b.status === 'REJECTED';
                    const foTime = formatPaymentTimestamp(b.sentToAccountantAt, b.date || b.payments[0]?.createdAt);
                    const accountantTime = formatPaymentTimestamp(b.acceptedByAccountantAt, b.payments[0]?.acceptedByAccountantAt);

                    return (
                      <React.Fragment key={b.bookingRef || idx}>
                        <tr className={`hover:bg-slate-50/60 transition ${isExpanded ? 'bg-slate-50/40' : ''}`}>
                          {/* Column 1: Booking Ref & Room */}
                          <td className="py-3.5 px-4 min-w-[210px] whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-black text-xs text-emerald-800 tracking-tight whitespace-nowrap">{b.bookingRef}</span>
                              <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200/60 shrink-0 whitespace-nowrap">
                                Room {b.roomNumbers}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono text-slate-400 block mt-0.5 whitespace-nowrap">
                              {b.checkIn} → {b.checkOut}
                            </span>
                          </td>

                          {/* Column 2: Guest Name */}
                          <td className="py-3.5 px-4 min-w-[140px]">
                            <span className="font-bold text-slate-900 block whitespace-nowrap">{b.guestName}</span>
                            <span className="text-[10px] text-slate-400 whitespace-nowrap">Method: {Array.from(b.paymentMethods).join(', ') || 'Cash'}</span>
                          </td>

                          {/* Column 3: Total Settled Amount */}
                          <td className="py-3.5 px-4 min-w-[160px] whitespace-nowrap">
                            <span className="font-mono font-black text-slate-900 text-xs block">
                              LKR {b.totalLkrEquivalent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500">
                              {b.currency} {b.grossBillValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </td>

                          {/* Column 4: Payment Breakdown */}
                          <td className="py-3.5 px-4 min-w-[180px]">
                            <div className="flex flex-wrap gap-1 items-center">
                              {b.advancePaid > 0 && (
                                <span className="text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/60 px-2 py-0.5 rounded-md whitespace-nowrap">
                                  Adv: {b.currency} {b.advancePaid.toLocaleString()}
                                </span>
                              )}
                              {b.finalPaid > 0 && (
                                <span className="text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200/60 px-2 py-0.5 rounded-md whitespace-nowrap">
                                  Final: {b.currency} {b.finalPaid.toLocaleString()}
                                </span>
                              )}
                              {b.extraNightsPrice > 0 && (
                                <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100/60 px-2 py-0.5 rounded-md whitespace-nowrap">
                                  +1N: {b.currency} {b.extraNightsPrice.toLocaleString()}
                                </span>
                              )}
                              {b.extraPersonsPrice > 0 && (
                                <span className="text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-100/60 px-2 py-0.5 rounded-md whitespace-nowrap">
                                  +1P: {b.currency} {b.extraPersonsPrice.toLocaleString()}
                                </span>
                              )}
                              <span className="text-[10px] text-slate-400 font-bold ml-1 whitespace-nowrap">
                                ({b.payments.length} slip{b.payments.length > 1 ? 's' : ''})
                              </span>
                            </div>
                          </td>

                          {/* Column 5: FO Sent Time */}
                          <td className="py-3.5 px-4 min-w-[170px] whitespace-nowrap">
                            <div className="flex items-center gap-1.5 text-xs text-slate-700 font-semibold">
                              <Clock size={12} className="text-emerald-600 shrink-0" />
                              <span className="font-mono text-[11px]">{foTime}</span>
                            </div>
                            <span className="text-[9px] font-bold text-slate-400 block ml-4">Front Office Dispatch</span>
                          </td>

                          {/* Column 6: Accountant Action Time & Feedback */}
                          <td className="py-3.5 px-4 min-w-[190px]">
                            <div className="flex items-center gap-1.5 text-xs text-slate-700 font-semibold whitespace-nowrap">
                              <ShieldCheck size={13} className={isAccepted ? 'text-emerald-600 shrink-0' : isRejected ? 'text-rose-600 shrink-0' : 'text-slate-400 shrink-0'} />
                              <span className="font-mono text-[11px]">{accountantTime !== '-' ? accountantTime : (isAccepted ? 'Accepted' : isRejected ? 'Rejected' : '-')}</span>
                            </div>
                            {isRejected && b.rejectionReasons.length > 0 && (
                              <div className="mt-1 p-1 px-2 bg-rose-50 border border-rose-200 rounded-md text-[10px] text-rose-800 font-medium max-w-xs">
                                <span className="font-bold text-rose-900">Reason: </span>
                                {b.rejectionReasons.join(', ')}
                              </div>
                            )}
                            {isAccepted && (
                              <span className="text-[9px] font-bold text-emerald-700 block ml-4 whitespace-nowrap">Verified & Reconciled</span>
                            )}
                          </td>

                          {/* Column 7: Status */}
                          <td className="py-3.5 px-4 min-w-[120px] text-center whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                              isAccepted 
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-200/80 shadow-2xs' 
                                : isRejected 
                                ? 'bg-rose-100 text-rose-800 border border-rose-200/80 shadow-2xs' 
                                : 'bg-amber-100 text-amber-800 border border-amber-200/80'
                            }`}>
                              {isAccepted ? <Check size={11} className="stroke-[3]" /> : isRejected ? <X size={11} className="stroke-[3]" /> : '●'}
                              {b.status}
                            </span>
                          </td>

                          {/* Column 8: Actions */}
                          <td className="py-3.5 px-4 min-w-[160px] text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1.5">
                              {b.payments.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenInvoice(b.payments[0], b)}
                                  className="p-1.5 px-2.5 text-[11px] font-black text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/90 rounded-lg flex items-center gap-1 transition cursor-pointer shadow-2xs whitespace-nowrap"
                                  title="View Invoices"
                                >
                                  <Receipt size={12} /> View Invoices
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => toggleExpandCard(b.bookingRef)}
                                className="p-1.5 text-slate-500 hover:text-slate-800 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition cursor-pointer"
                                title={isExpanded ? "Collapse itemized breakdown" : "Expand itemized breakdown"}
                              >
                                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Expandable nested table row for itemized slips */}
                        {isExpanded && (
                          <tr className="bg-slate-50/90 border-y border-slate-200/80">
                            <td colSpan={8} className="p-4">
                              <div className="bg-white rounded-xl border border-slate-200 p-3 space-y-2.5 shadow-2xs">
                                <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                                  <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider flex items-center gap-1.5">
                                    <FileText size={13} className="text-emerald-600" />
                                    Itemized Handover Slips ({b.payments.length} Items for {b.bookingRef})
                                  </span>
                                  <span className="text-[10px] font-bold text-slate-400 font-mono">
                                    Room: {b.roomNumbers} • Guest: {b.guestName}
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                  {b.payments.map((p, pIdx) => {
                                    const ref = (p.referenceNumber || p.receiptNumber || p.bookingRef || '').toUpperCase();
                                    const rem = (p.remarks || '').toUpperCase();
                                    const isExtraNight = ref.includes('/1N') || ref.includes('/EN') || rem.includes('EXTRA NIGHT');
                                    const isExtraPerson = ref.includes('/1P') || rem.includes('ONE PERSON') || rem.includes('EXTRA PERSON');
                                    const isFinal = p.paymentType === 'FINAL' || rem.includes('FINAL') || rem.includes('SETTLEMENT');
                                    
                                    const itemTypeLabel = isExtraNight ? 'Extra Night' : isExtraPerson ? 'Extra Person' : isFinal ? 'Final Settlement' : 'Advance Payment';
                                    const itemBadgeColor = isExtraNight ? 'bg-indigo-100 text-indigo-800' : isExtraPerson ? 'bg-purple-100 text-purple-800' : isFinal ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800';
                                    
                                    const paidTimestamp = formatPaymentTimestamp(p.createdAt, p.paymentDate);
                                    const pFoSentTime = formatPaymentTimestamp(p.sentToAccountantAt);
                                    const pAccTime = formatPaymentTimestamp(p.acceptedByAccountantAt);

                                    return (
                                      <div key={p.id || pIdx} className="bg-slate-50/70 p-3 rounded-lg border border-slate-200/80 space-y-2 text-xs">
                                        <div className="flex items-center justify-between">
                                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${itemBadgeColor}`}>
                                            {itemTypeLabel}
                                          </span>
                                          <span className="font-mono font-bold text-slate-800 text-[11px]">
                                            {p.receiptNumber || p.referenceNumber || `Item #${p.id}`}
                                          </span>
                                        </div>

                                        <div className="space-y-1 text-[11px] text-slate-600">
                                          <div className="flex justify-between">
                                            <span className="text-slate-400">Amount:</span>
                                            <strong className="font-mono text-slate-900">{p.currencyCode || p.currency || 'USD'} {(parseFloat(p.amount || p.amountInCurrency || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                                          </div>
                                          <div className="flex justify-between">
                                            <span className="text-slate-400">LKR Eqv:</span>
                                            <strong className="font-mono text-emerald-800">LKR {(parseFloat(p.amountLkr || p.convertedAmountLkr || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong>
                                          </div>
                                          <div className="flex justify-between">
                                            <span className="text-slate-400">Method:</span>
                                            <strong className="text-slate-800 flex items-center gap-1.5">
                                              {p.paymentMethod || 'Cash'}
                                              {(p.splitGroupId || p.isSplitPayment) && (
                                                <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider bg-indigo-100 text-indigo-700 rounded">
                                                  SPLIT
                                                </span>
                                              )}
                                            </strong>
                                          </div>
                                          <div className="flex justify-between">
                                            <span className="text-slate-400">Paid At:</span>
                                            <span className="font-mono text-slate-700">{paidTimestamp}</span>
                                          </div>
                                          {pFoSentTime !== '-' && (
                                            <div className="flex justify-between">
                                              <span className="text-slate-400">FO Sent:</span>
                                              <span className="font-mono text-emerald-700 font-semibold">{pFoSentTime}</span>
                                            </div>
                                          )}
                                          {pAccTime !== '-' && (
                                            <div className="flex justify-between">
                                              <span className="text-slate-400">Action At:</span>
                                              <span className="font-mono text-slate-800 font-semibold">{pAccTime}</span>
                                            </div>
                                          )}
                                        </div>

                                        <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between">
                                          <button
                                            type="button"
                                            onClick={() => handleOpenInvoice(p, b)}
                                            className="text-[10px] font-extrabold text-emerald-700 hover:text-emerald-800 bg-white hover:bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-md flex items-center gap-1 transition cursor-pointer shadow-2xs"
                                          >
                                            <Receipt size={11} /> View Invoice
                                          </button>
                                          {p.slipPath && !p.slipPath.includes('dummy_slip.png') && p.slipPath.trim() !== '' && (
                                            <a 
                                              href={p.slipPath.startsWith('http') || p.slipPath.startsWith('data:') ? p.slipPath : `${API_BASE.replace('/api', '')}${p.slipPath.startsWith('/') ? '' : '/'}${p.slipPath}`} 
                                              target="_blank" 
                                              rel="noopener noreferrer" 
                                              className="text-[10px] text-blue-600 hover:underline font-bold inline-block"
                                            >
                                              Slip ↗
                                            </a>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredBookings.length === 0 && (
              <div className="p-12 text-center space-y-2">
                <div className="h-12 w-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={24} />
                </div>
                <h4 className="text-sm font-bold text-slate-800">No History Records Found</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  No accepted or rejected handovers match your search or filter criteria.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Modern Card Grid (For PENDING tab) */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredBookings.map((b) => {
            const isSelected = selectedBookingRefs.includes(b.bookingRef);
            const isExpanded = expandedCards.has(b.bookingRef);

            return (
              <div 
                key={b.bookingRef}
                className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden shadow-xs hover:shadow-md ${
                  isSelected 
                    ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-emerald-500/5' 
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {/* Card Header */}
                <div className="p-4 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {isFrontOfficer && b.status === 'PENDING' ? (
                      <div 
                        className="h-5 w-5 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shrink-0 shadow-2xs" 
                        title="Already submitted to Accountant. Waiting for verification."
                      >
                        <Clock size={12} className="animate-pulse" />
                      </div>
                    ) : (
                      <input 
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectBooking(b.bookingRef)}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer shrink-0"
                      />
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-sm text-emerald-800 tracking-tight">{b.bookingRef}</span>
                        <span className="text-[10px] font-bold bg-white text-slate-700 border border-slate-200 px-2 py-0.5 rounded-md shadow-2xs">
                          Room {b.roomNumbers}
                        </span>
                      </div>
                      <h3 className="text-xs font-black text-slate-800 mt-0.5">{b.guestName}</h3>
                    </div>
                  </div>

                  <div className="text-right flex flex-col items-end gap-1">
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                      b.status === 'ACCEPTED' 
                        ? 'bg-emerald-100 text-emerald-800' 
                        : b.status === 'PENDING' 
                        ? 'bg-amber-100 text-amber-800' 
                        : b.status === 'REJECTED' 
                        ? 'bg-rose-100 text-rose-800' 
                        : 'bg-blue-50 text-blue-800 border border-blue-100'
                    }`}>
                      {b.status === 'NONE' ? (isFrontOfficer ? '● Ready for Handover' : 'Pending FO') : `● ${b.status}`}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 font-medium">
                      {b.checkIn} → {b.checkOut}
                    </span>
                  </div>
                </div>

                {/* Card Body: Financial Summary Tiles */}
                <div className="p-4 space-y-3.5">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                    <div className="p-2.5 bg-slate-50/80 border border-slate-200/70 rounded-xl flex flex-col justify-between">
                      <p className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Gross Total</p>
                      <div className="mt-0.5">
                        <p className="font-mono font-bold text-xs text-slate-800">
                          {b.currency} {b.grossBillValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>

                    <div className="p-2.5 bg-emerald-50/50 border border-emerald-200/70 rounded-xl flex flex-col justify-between">
                      <p className="text-[9px] uppercase font-bold text-emerald-700 tracking-wider">Net Payable</p>
                      <div className="mt-0.5">
                        <p className="font-mono font-black text-xs text-emerald-900">
                          {b.currency} {b.netPayable.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>

                    <div className="p-2.5 bg-amber-50/50 border border-amber-200/70 rounded-xl flex flex-col justify-between">
                      <p className="text-[9px] uppercase font-bold text-amber-700 tracking-wider">Advance Paid</p>
                      <div className="mt-0.5">
                        <p className="font-mono font-bold text-xs text-amber-800">
                          {b.currency} {b.advancePaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                        {b.advancePaidOrig?.currency && b.advancePaidOrig.currency !== b.currency && (
                          <span className="inline-block text-[9px] font-semibold text-amber-700 bg-amber-100/70 px-1.5 py-0.2 rounded mt-0.5">
                            Paid: {b.advancePaidOrig.currency} {b.advancePaidOrig.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-2.5 bg-blue-50/50 border border-blue-200/70 rounded-xl flex flex-col justify-between">
                      <p className="text-[9px] uppercase font-bold text-blue-700 tracking-wider">Final Settlement</p>
                      <div className="mt-0.5">
                        <p className="font-mono font-bold text-xs text-blue-800">
                          {b.currency} {b.finalPaid.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                        {b.finalPaidOrig?.currency && b.finalPaidOrig.currency !== b.currency && (
                          <span className="inline-block text-[9px] font-semibold text-blue-700 bg-blue-100/70 px-1.5 py-0.2 rounded mt-0.5">
                            Paid: {b.finalPaidOrig.currency} {b.finalPaidOrig.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {b.extraNightsPrice > 0 && (
                       <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-100/60 px-2 py-0.5 rounded-lg flex items-center gap-1">
                         <BedDouble size={11} /> Extra Night: {b.currency} {b.extraNightsPrice.toLocaleString()} {b.extraNightDue > 0 ? `(Due: ${b.currency} ${b.extraNightDue.toLocaleString()})` : '(Settled)'}
                       </span>
                    )}
                    {b.extraPersonsPrice > 0 && (
                       <span className="text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-100/60 px-2 py-0.5 rounded-lg flex items-center gap-1">
                         <User size={11} /> Extra Person: {b.currency} {b.extraPersonsPrice.toLocaleString()} {b.extraPersonDue > 0 ? `(Due: ${b.currency} ${b.extraPersonDue.toLocaleString()})` : '(Settled)'}
                       </span>
                    )}
                    {b.otherChargesPrice > 0 && (
                       <span className="text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/80 px-2 py-0.5 rounded-lg flex items-center gap-1" title={b.otherChargesRemarks || 'Other Charges'}>
                         <Receipt size={11} /> Other Charges: {b.currency} {b.otherChargesPrice.toLocaleString()}
                       </span>
                    )}
                    {b.totalBankCharges > 0 && (
                       <span className="text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200/80 px-2 py-0.5 rounded-lg flex items-center gap-1" title="Bank / Card Processing Charges">
                         <CreditCard size={11} /> Charges: LKR {b.totalBankCharges.toLocaleString()}
                       </span>
                    )}
                    {b.discountVal > 0 && (
                       <span className="text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-100/60 px-2 py-0.5 rounded-lg flex items-center gap-1">
                         <Tag size={11} /> Discount: -{b.currency} {b.discountVal.toLocaleString()}
                       </span>
                    )}
                    {b.remainingBalance > 0 && (
                       <span className="text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-lg">
                         Due: {b.currency} {b.remainingBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                       </span>
                    )}
                    <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-lg ml-auto">
                      Method: {Array.from(b.paymentMethods).join(', ') || 'Direct'}
                    </span>
                  </div>

                  {b.status === 'REJECTED' && b.rejectionReasons.length > 0 && (
                    <div className="p-2.5 bg-rose-50/80 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium">
                      <p className="font-bold flex items-center gap-1 text-[11px] text-rose-900">
                        <AlertCircle size={13} /> Rejection Reason from Accountant:
                      </p>
                      <p className="mt-0.5 text-[11px]">{b.rejectionReasons.join(', ')}</p>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-[9px] uppercase font-bold text-slate-400">Total Handover LKR</span>
                      <p className="font-mono font-black text-sm text-slate-900">
                        LKR {b.totalLkrEquivalent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </div>

                    <button 
                      onClick={() => toggleExpandCard(b.bookingRef)}
                      className="flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-emerald-700 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 rounded-xl border border-slate-200/80 transition cursor-pointer"
                    >
                      {isExpanded ? (
                        <>Hide Transactions <ChevronUp size={13} /></>
                      ) : (
                        <>View {b.payments.length} Transaction(s) <ChevronDown size={13} /></>
                      )}
                    </button>
                  </div>

                  {/* Expanded Individual Receipts & Breakdown */}
                  {isExpanded && (
                    <div className="pt-2 space-y-2 border-t border-slate-100 bg-slate-50/60 p-3 rounded-xl">
                      <div className="flex justify-between items-center pb-1 border-b border-slate-200/60">
                        <p className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Itemized Handover Breakdown & Timestamps</p>
                        <span className="text-[9px] font-bold text-slate-400">{b.payments.length} Item(s)</span>
                      </div>
                      <div className="space-y-1.5">
                        {b.payments.map((p, pIdx) => {
                          const ref = (p.referenceNumber || p.receiptNumber || p.bookingRef || '').toUpperCase();
                          const rem = (p.remarks || '').toUpperCase();
                          const isExtraNight = ref.includes('/1N') || ref.includes('/EN') || rem.includes('EXTRA NIGHT');
                          const isExtraPerson = ref.includes('/1P') || rem.includes('ONE PERSON') || rem.includes('EXTRA PERSON');
                          const isAdvanceTagged = rem.includes('ADVANCE') || rem.includes('ADANVE') || p.paymentType === 'ADVANCE' || Boolean(p.isAdvancePayment);
                          const isFinal = !isAdvanceTagged && (p.paymentType === 'FINAL' || rem.includes('FINAL') || rem.includes('SETTLEMENT'));
                          
                          const itemTypeLabel = isExtraNight ? 'Extra Night' : isExtraPerson ? 'Extra Person' : isFinal ? 'Final Settlement' : 'Advance Payment';
                          const itemBadgeColor = isExtraNight ? 'bg-indigo-100 text-indigo-800' : isExtraPerson ? 'bg-purple-100 text-purple-800' : isFinal ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800';
                          
                          const paidTimestamp = formatPaymentTimestamp(p.createdAt, p.paymentDate);

                          return (
                            <div key={p.id || pIdx} className="bg-white p-2.5 rounded-lg border border-slate-200/70 flex items-center justify-between text-xs hover:border-slate-300 transition">
                              <div className="space-y-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-md ${itemBadgeColor}`}>
                                    {itemTypeLabel}
                                  </span>
                                  <span className="font-mono font-bold text-slate-800 text-[10px]">
                                    {p.receiptNumber || p.referenceNumber || `Item #${p.id}`}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-[10px] text-slate-500 font-medium flex-wrap">
                                  <span>Method: <strong className="text-slate-700">{p.paymentMethod || 'Cash'}</strong></span>
                                  <span>•</span>
                                  <span className="flex items-center gap-1 text-slate-600">
                                    <Calendar size={10} className="text-emerald-600" />
                                    Paid: <strong className="text-slate-800">{paidTimestamp}</strong>
                                  </span>
                                </div>
                              </div>

                              <div className="text-right flex flex-col items-end gap-1">
                                {(() => {
                                  const itemOtherMatch = p.remarks?.match(/\[Other Charges: ([\d.]+)\]/i);
                                  const itemOther = itemOtherMatch ? parseFloat(itemOtherMatch[1]) || 0 : 0;
                                  const rawItemAmt = parseFloat(p.amount || p.amountInCurrency || 0);
                                  const pExRate = parseFloat(p.exchangeRate) || parseFloat(b.exchangeRate) || 1;
                                  const pLkr = parseFloat(p.amountLkr || p.convertedAmountLkr || 0);
                                  let dispItemAmt = rawItemAmt;
                                  if (itemOther > 0 && Math.abs(rawItemAmt - (b.baseRoomPrice || 0)) < 0.01) {
                                    dispItemAmt = Math.max(0, rawItemAmt - itemOther);
                                  }
                                  return (
                                    <>
                                      <p className="font-mono font-black text-slate-900 text-xs">
                                        {p.currencyCode || p.currency || 'USD'} {dispItemAmt.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                      </p>
                                      <p className="text-[10px] font-mono font-semibold text-emerald-800">
                                        LKR {pLkr.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                      </p>
                                    </>
                                  );
                                })()}
                                <div className="flex items-center gap-1.5 mt-0.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenInvoice(p, b)}
                                    className="text-[10px] font-extrabold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-2 py-0.5 rounded-md flex items-center gap-1 transition cursor-pointer shadow-2xs"
                                  >
                                    <Receipt size={11} /> Invoice
                                  </button>
                                  {p.slipPath && !p.slipPath.includes('dummy_slip.png') && p.slipPath.trim() !== '' && (
                                    <a 
                                      href={p.slipPath.startsWith('http') || p.slipPath.startsWith('data:') ? p.slipPath : `${API_BASE.replace('/api', '')}${p.slipPath.startsWith('/') ? '' : '/'}${p.slipPath}`} 
                                      target="_blank" 
                                      rel="noopener noreferrer" 
                                      className="text-[10px] text-blue-600 hover:underline font-bold inline-block"
                                    >
                                      Slip ↗
                                    </a>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {filteredBookings.length === 0 && (
            <div className="col-span-full bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-2">
              <div className="h-12 w-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <CheckCircle2 size={24} />
              </div>
              <h4 className="text-sm font-bold text-slate-800">All caught up!</h4>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                No pending guest settlements waiting for handover or accountant approval.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Invoice / Receipt Preview Modal */}
      {showReceiptModal && selectedPaymentForReceipt && receiptData && selectedRegForReceipt && associatedBookingForReceipt && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col p-6 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <Receipt size={18} className="text-emerald-600" /> 
                <span>Invoice / Receipt Preview - <strong className="font-mono text-emerald-800">{receiptData.receiptNumber}</strong></span>
              </h3>
              <button
                onClick={() => setShowReceiptModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-50 rounded-lg cursor-pointer transition"
              >
                <X size={16} />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto border border-slate-200 rounded-xl bg-slate-50 p-6 flex justify-center">
              <div className="bg-white shadow-sm border border-slate-150 rounded-lg p-2 max-w-[760px] w-full">
                <AdvanceReceiptPrint
                  receiptData={receiptData}
                  selectedPaymentForReceipt={selectedPaymentForReceipt}
                  selectedReg={selectedRegForReceipt}
                  associatedBooking={associatedBookingForReceipt}
                  payments={selectedGroupPaymentsForReceipt.length > 0 ? selectedGroupPaymentsForReceipt : payments}
                  bookings={bookings}
                  forceLkr={forceReceiptLkr}
                />
              </div>
            </div>
            
            <div className="flex justify-between items-center pt-2 border-t border-slate-100 flex-wrap gap-2">
              <div className="text-xs text-slate-500 font-medium">
                Guest: <strong className="text-slate-800">{selectedRegForReceipt.guestName}</strong> • Room: <strong className="text-slate-800">{selectedRegForReceipt.roomNumber}</strong>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setForceReceiptLkr(false);
                    setTimeout(() => {
                      window.print();
                    }, 150);
                  }}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer transition shadow-sm text-xs"
                >
                  <Printer size={13} /> Print
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForceReceiptLkr(true);
                    setTimeout(() => {
                      window.print();
                      setForceReceiptLkr(false);
                    }, 200);
                  }}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer transition shadow-sm text-xs"
                >
                  <Printer size={13} /> Print in LKR
                </button>
                <button
                  type="button"
                  onClick={() => setShowReceiptModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold cursor-pointer transition text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-100 w-full max-w-md rounded-2xl p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 text-rose-700">
                <X size={16} /> Reject Consolidated Handover
              </h3>
              <button 
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectionReason('');
                }} 
                className="text-xs text-slate-400 hover:text-slate-600 font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            
            <div className="space-y-3">
              <p className="text-[11px] font-semibold text-slate-500">
                Please enter a reason for rejecting the selected {selectedBookingRefs.length} booking package(s). Front Office staff will review and make corrections.
              </p>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Rejection Reason</label>
                <textarea 
                  required
                  rows="3"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. Extra night rate does not match or bank slip reference is missing."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-medium text-slate-700 focus:outline-none focus:border-rose-500 min-h-[80px]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 text-xs font-bold">
              <button 
                type="button" 
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectionReason('');
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
              <button 
                type="button" 
                onClick={handleRejectTransactions}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-md shadow-rose-500/10 transition cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print-only layout */}
      <div className="print-only">
        {showReceiptModal && selectedPaymentForReceipt && receiptData && selectedRegForReceipt && associatedBookingForReceipt && (
          <AdvanceReceiptPrint
            ref={receiptRef}
            receiptData={receiptData}
            selectedPaymentForReceipt={selectedPaymentForReceipt}
            selectedReg={selectedRegForReceipt}
            associatedBooking={associatedBookingForReceipt}
            payments={selectedGroupPaymentsForReceipt.length > 0 ? selectedGroupPaymentsForReceipt : payments}
            bookings={bookings}
            forceLkr={forceReceiptLkr}
          />
        )}
      </div>
    </div>
  );
};

export default Handover;
