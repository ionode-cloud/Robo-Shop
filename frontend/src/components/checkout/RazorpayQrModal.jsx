import { useState, useEffect, useRef } from 'react';
import { FiCheckCircle, FiClock, FiAlertCircle, FiRefreshCw, FiX, FiShield, FiCreditCard } from 'react-icons/fi';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import RoboLoader from '../ui/RoboLoader';

const SUPPORTED_UPI_APPS = [
  { name: 'Google Pay', short: 'GPay', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { name: 'PhonePe', short: 'PhonePe', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  { name: 'Paytm', short: 'Paytm', color: 'bg-sky-50 text-sky-700 border-sky-200' },
  { name: 'BHIM', short: 'BHIM', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { name: 'Amazon Pay', short: 'Amazon Pay', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  { name: 'CRED', short: 'CRED', color: 'bg-slate-100 text-slate-800 border-slate-300' },
];

export default function RazorpayQrModal({
  open,
  orderId,
  amountInr,
  qrImageUrl,
  qrCloseBy,
  onSuccess,
  onRetryQr,
  onSwitchToCheckout,
  onClose,
}) {
  const [status, setStatus] = useState('PENDING');
  const [statusMessage, setStatusMessage] = useState('Scan the dynamic QR code with any UPI app to complete payment.');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [checking, setChecking] = useState(false);
  const settledRef = useRef(false);

  useEffect(() => {
    if (!open || !orderId) return undefined;
    settledRef.current = false;
    setStatus('PENDING');
    setStatusMessage('Scan the dynamic QR code with any UPI app to complete payment.');

    const computeRemaining = () => {
      if (!qrCloseBy) return 0;
      const closeMs = typeof qrCloseBy === 'number' ? qrCloseBy * 1000 : new Date(qrCloseBy).getTime();
      return Math.max(0, Math.ceil((closeMs - Date.now()) / 1000));
    };
    setSecondsLeft(computeRemaining());

    const timer = setInterval(() => {
      const left = computeRemaining();
      setSecondsLeft(left);
      if (left <= 0 && !settledRef.current) {
        setStatus((prev) => (prev === 'CAPTURED' ? prev : 'EXPIRED'));
        setStatusMessage('QR code expired. Generate a fresh QR code or choose another payment option.');
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [open, orderId, qrCloseBy]);

  useEffect(() => {
    if (!open || !orderId) return undefined;

    const reconcileStatus = async (manual = false) => {
      if (settledRef.current) return;
      if (manual) setChecking(true);
      try {
        const { data } = await api.get(`/payment/status/${encodeURIComponent(orderId)}`);
        if (settledRef.current) return;

        if (data?.paid && data?.status === 'CAPTURED' && data?.order) {
          settledRef.current = true;
          setStatus('CAPTURED');
          setStatusMessage('Payment confirmed! Redirecting to order confirmation...');
          setTimeout(() => onSuccess?.(data.order), 600);
          return;
        }

        if (data?.status === 'AUTHORIZED') {
          setStatus('AUTHORIZED');
          setStatusMessage('Payment authorized! Confirming capture with your bank...');
        } else if (data?.qrExpired || data?.status === 'FAILED') {
          setStatus(data?.qrExpired ? 'EXPIRED' : 'FAILED');
          setStatusMessage(
            data?.failureReason || 'Payment was not completed or the QR code expired.'
          );
        }
      } catch (err) {
        if (manual) {
          setStatusMessage(err.response?.data?.message || 'Unable to verify status right now.');
        }
      } finally {
        if (manual) setChecking(false);
      }
    };

    const pollInterval = setInterval(() => reconcileStatus(false), 3000);

    const socket = getSocket();
    const onPaymentSocket = (evt) => {
      if (!evt || evt.razorpayOrderId !== orderId || settledRef.current) return;
      if (evt.status === 'CAPTURED') {
        reconcileStatus(false);
      } else if (evt.status === 'AUTHORIZED') {
        setStatus('AUTHORIZED');
        setStatusMessage('Payment authorized! Finalizing confirmation...');
      } else if (evt.status === 'FAILED') {
        setStatus('FAILED');
        setStatusMessage(evt.failureReason || 'Payment failed.');
      }
    };
    socket.on('payment_status_update', onPaymentSocket);

    return () => {
      clearInterval(pollInterval);
      socket.off('payment_status_update', onPaymentSocket);
    };
  }, [open, orderId, onSuccess]);

  if (!open) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-gray-200 overflow-hidden">
        {/* Clean White + Brand Header */}
        <div className="bg-[#005274] text-white px-5 py-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-white/80 font-bold">
              ComponentsDukan • Razorpay UPI QR
            </p>
            <p className="text-xl font-black tabular-nums mt-0.5">
              ₹{Number(amountInr || 0).toLocaleString('en-IN')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center transition"
            aria-label="Close QR payment window"
          >
            <FiX />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Order Ref & Live Status Pill */}
          <div className="flex items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5">
            <div className="min-w-0">
              <span className="text-[10px] text-gray-400 font-bold uppercase block">Razorpay Order ID</span>
              <span className="font-mono font-bold text-gray-800 truncate block">{orderId}</span>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide shrink-0 ${
                status === 'CAPTURED'
                  ? 'bg-emerald-100 text-emerald-800'
                  : status === 'FAILED' || status === 'EXPIRED'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-amber-100 text-amber-800'
              }`}
            >
              {status}
            </span>
          </div>

          {/* QR Image / Status Body */}
          {status === 'CAPTURED' ? (
            <div className="py-8 text-center space-y-2">
              <FiCheckCircle className="text-5xl text-emerald-600 mx-auto" />
              <p className="text-base font-bold text-gray-900">Payment Successful!</p>
              <p className="text-xs text-gray-500">{statusMessage}</p>
            </div>
          ) : status === 'FAILED' || status === 'EXPIRED' ? (
            <div className="py-6 text-center space-y-3 bg-rose-50/60 border border-rose-200 rounded-2xl px-4">
              <FiAlertCircle className="text-4xl text-rose-600 mx-auto" />
              <div>
                <p className="text-sm font-bold text-gray-900">
                  {status === 'EXPIRED' ? 'QR Code Expired' : 'Payment Not Completed'}
                </p>
                <p className="text-xs text-gray-600 mt-1">{statusMessage}</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <button
                  type="button"
                  onClick={onRetryQr}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-[#005274] hover:bg-[#00415c] text-white text-xs font-bold py-2.5 px-4 rounded-xl transition"
                >
                  <FiRefreshCw /> Generate New QR
                </button>
                <button
                  type="button"
                  onClick={onSwitchToCheckout}
                  className="flex-1 flex items-center justify-center gap-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-800 text-xs font-bold py-2.5 px-4 rounded-xl transition"
                >
                  <FiCreditCard /> All Payment Options
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-col items-center">
                <div className="p-3 bg-white border-2 border-slate-200 rounded-2xl shadow-sm">
                  {qrImageUrl ? (
                    <img
                      src={qrImageUrl}
                      alt={`Dynamic UPI QR for order ${orderId}`}
                      className="w-56 h-56 object-contain bg-white"
                    />
                  ) : (
                    <div className="w-56 h-56 flex items-center justify-center">
                      <RoboLoader size="md" label="Loading QR..." />
                    </div>
                  )}
                </div>

                {secondsLeft > 0 && (
                  <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#005274] bg-sky-50 border border-[#005274]/20 px-3 py-1 rounded-full">
                    <FiClock className="animate-pulse" />
                    <span>Expires in {formattedTime}</span>
                  </div>
                )}

                <p className="text-xs text-center text-gray-600 font-medium mt-2.5 px-2">
                  {statusMessage}
                </p>
              </div>

              {/* Eligible UPI App Icons / Badges */}
              <div className="border-t border-gray-100 pt-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 text-center mb-2">
                  Scan with any UPI App
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {SUPPORTED_UPI_APPS.map((app) => (
                    <span
                      key={app.name}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${app.color}`}
                    >
                      {app.short}
                    </span>
                  ))}
                </div>
              </div>

              {/* Manual verify & switch actions */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={onSwitchToCheckout}
                  className="text-xs font-bold text-[#005274] hover:underline"
                >
                  Use Cards / Netbanking / Apps
                </button>
                <button
                  type="button"
                  disabled={checking}
                  onClick={async () => {
                    setChecking(true);
                    try {
                      const { data } = await api.get(`/payment/status/${encodeURIComponent(orderId)}`);
                      if (data?.paid && data?.order) {
                        settledRef.current = true;
                        setStatus('CAPTURED');
                        onSuccess?.(data.order);
                      } else if (data?.qrExpired || data?.status === 'FAILED') {
                        setStatus(data?.qrExpired ? 'EXPIRED' : 'FAILED');
                        setStatusMessage(data?.failureReason || 'Payment not confirmed yet.');
                      } else {
                        setStatusMessage('Waiting for UPI confirmation from your app...');
                      }
                    } finally {
                      setChecking(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 disabled:opacity-60 transition"
                >
                  <FiRefreshCw className={checking ? 'animate-spin' : ''} />
                  {checking ? 'Checking...' : 'Check Status'}
                </button>
              </div>
            </>
          )}
        </div>

        <div className="bg-gray-50 border-t border-gray-100 px-5 py-2.5 flex items-center justify-between text-[11px] text-gray-500">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <FiShield className="text-emerald-600" /> Verified via Razorpay Backend
          </span>
          {status !== 'CAPTURED' && (
            <button
              type="button"
              onClick={onClose}
              className="font-bold text-gray-600 hover:text-gray-900"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
