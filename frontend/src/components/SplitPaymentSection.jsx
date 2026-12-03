import React from 'react';
import { Plus, Trash2, Sparkles } from 'lucide-react';

export default function SplitPaymentSection({
  isSplitMode,
  setIsSplitMode,
  splits,
  setSplits,
  currencyCode,
  totalDue,
  bookingCurrency,
  exchangeRate
}) {
  const splitSum = splits.reduce((acc, s) => acc + (parseFloat(s.amountInCurrency) || 0), 0);
  const remaining = Math.max(0, (parseFloat(totalDue) || 0) - splitSum);
  const isOverpaid = (parseFloat(totalDue) || 0) > 0 && splitSum > (parseFloat(totalDue) || 0) + 0.01;
  const exRateNum = parseFloat(exchangeRate) || 1;
  const showConvertedPreview = bookingCurrency && currencyCode && bookingCurrency.toUpperCase() !== currencyCode.toUpperCase() && splitSum > 0 && exRateNum > 0;
  const convertedToBookingCurr = showConvertedPreview
    ? (currencyCode.toUpperCase() === 'LKR' ? splitSum / exRateNum : splitSum * exRateNum)
    : splitSum;

  const handleAddRow = () => {
    setSplits([
      ...splits,
      { paymentMethod: 'Card', amountInCurrency: '', cardFee: '', referenceNumber: '' }
    ]);
  };

  const handleRemoveRow = (idx) => {
    if (splits.length <= 2) return;
    setSplits(splits.filter((_, i) => i !== idx));
  };

  const handleRowChange = (idx, field, value) => {
    const updated = splits.map((row, i) => {
      if (i !== idx) return row;
      const next = { ...row, [field]: value };
      if (field === 'paymentMethod') {
        if (value === 'Card') {
          const amt = parseFloat(next.amountInCurrency) || 0;
          next.cardFee = amt > 0 ? (amt * 0.03).toFixed(2) : '';
        } else {
          next.cardFee = '';
        }
      } else if (field === 'amountInCurrency' && next.paymentMethod === 'Card') {
        const amt = parseFloat(value) || 0;
        next.cardFee = amt > 0 ? (amt * 0.03).toFixed(2) : '';
      }
      return next;
    });
    setSplits(updated);
  };

  const handleFillRemaining = (idx) => {
    const otherSum = splits.reduce(
      (acc, s, i) => (i === idx ? acc : acc + (parseFloat(s.amountInCurrency) || 0)),
      0
    );
    const rem = Math.max(0, (parseFloat(totalDue) || 0) - otherSum);
    handleRowChange(idx, 'amountInCurrency', rem > 0 ? rem.toFixed(2) : '0.00');
  };

  return (
    <div className="col-span-2 space-y-2">
      <div className="flex items-center justify-between bg-slate-100 p-1 rounded-lg">
        <button
          type="button"
          onClick={() => setIsSplitMode(false)}
          className={`flex-1 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md transition cursor-pointer ${
            !isSplitMode ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Single Payment
        </button>
        <button
          type="button"
          onClick={() => setIsSplitMode(true)}
          className={`flex-1 py-1 text-[10px] font-bold uppercase tracking-wider rounded-md transition cursor-pointer ${
            isSplitMode ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Split Payment
        </button>
      </div>

      {isSplitMode && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <span>Split Methods ({currencyCode})</span>
            <button
              type="button"
              onClick={handleAddRow}
              className="flex items-center gap-1 text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded transition cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Method
            </button>
          </div>

          <div className="space-y-2">
            {splits.map((row, idx) => (
              <div key={idx} className="bg-white border border-slate-200 rounded-lg p-2 space-y-1.5">
                <div className="grid grid-cols-12 gap-1.5 items-center">
                  <div className="col-span-4">
                    <select
                      value={row.paymentMethod}
                      onChange={(e) => handleRowChange(idx, 'paymentMethod', e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded px-1.5 py-1 text-[11px] font-medium text-slate-700 focus:outline-none"
                    >
                      <option value="Cash">Cash</option>
                      <option value="Card">Card</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div className="col-span-5 relative">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Amount"
                      value={row.amountInCurrency}
                      onChange={(e) => handleRowChange(idx, 'amountInCurrency', e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[11px] font-bold text-slate-800 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-3 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      title="Fill remaining balance"
                      onClick={() => handleFillRemaining(idx)}
                      className="p-1 text-blue-600 hover:bg-blue-50 rounded transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                    {splits.length > 2 && (
                      <button
                        type="button"
                        title="Remove row"
                        onClick={() => handleRemoveRow(idx)}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    placeholder="Ref / Slip No (optional)"
                    value={row.referenceNumber}
                    onChange={(e) => handleRowChange(idx, 'referenceNumber', e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-[10px] text-slate-700 focus:outline-none"
                  />
                  {row.paymentMethod === 'Card' && (
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="Card Fee (3%)"
                      value={row.cardFee}
                      onChange={(e) => handleRowChange(idx, 'cardFee', e.target.value)}
                      className="w-full bg-amber-50 border border-amber-200 rounded px-2 py-1 text-[10px] font-semibold text-amber-800 focus:outline-none"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className={`flex items-center justify-between text-[10px] font-bold px-2 py-1.5 rounded-lg ${
            isOverpaid ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
          }`}>
            <span>Split Sum: {splitSum.toFixed(2)} {currencyCode}</span>
            <span>
              {isOverpaid
                ? `Overpaid by ${(splitSum - (parseFloat(totalDue) || 0)).toFixed(2)}`
                : `Remaining: ${remaining.toFixed(2)} ${currencyCode}`}
            </span>
          </div>
          {showConvertedPreview && (
            <div className="text-[10px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-1 rounded-lg text-center">
              {currencyCode} {splitSum.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} @ {exRateNum} = {bookingCurrency} {convertedToBookingCurr.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} deducted from balance
            </div>
          )}
        </div>
      )}
    </div>
  );
}
