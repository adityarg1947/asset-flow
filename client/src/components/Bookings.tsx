import React, { useEffect, useState } from "react";
import {
  Calendar,
  Bookmark,
  Clock,
  Plus,
  AlertCircle,
  HelpCircle,
  CheckCircle2,
  Trash,
} from "lucide-react";
import { Asset, Booking, BookingStatus, UserRole } from "../types";

interface BookingsProps {
  apiFetch: (url: string, options?: any) => Promise<any>;
  userRole: UserRole;
  assets: Asset[];
}

export default function Bookings({ apiFetch, userRole, assets }: BookingsProps) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [purpose, setPurpose] = useState("");
  const [modalError, setModalError] = useState("");

  const loadBookings = async () => {
    try {
      setLoading(true);
      const data = await apiFetch("/api/bookings");
      setBookings(data);
      setError("");
    } catch (err: any) {
      setError(err.message || "Failed to download calendar resource bookings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, []);

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsset || !startDate || !endDate) {
      setModalError("Asset selection, start and end dates are required.");
      return;
    }

    try {
      setModalError("");
      await apiFetch("/api/bookings", {
        method: "POST",
        body: {
          assetId: selectedAsset,
          startDate,
          endDate,
          purpose,
        },
      });

      await loadBookings();
      setShowModal(false);
      // Reset
      setSelectedAsset("");
      setStartDate("");
      setEndDate("");
      setPurpose("");
    } catch (err: any) {
      setModalError(err.message || "Double Booking: This asset is already booked during this period.");
    }
  };

  const handleUpdateStatus = async (id: string, status: BookingStatus) => {
    try {
      await apiFetch(`/api/bookings/${id}/status`, {
        method: "PATCH",
        body: { status },
      });
      await loadBookings();
    } catch (err: any) {
      alert(err.message || "Failed to update booking status.");
    }
  };

  const getStatusLabel = (status: BookingStatus) => {
    const maps: Record<BookingStatus, string> = {
      [BookingStatus.UPCOMING]: "bg-blue-50 text-blue-700 border-blue-200",
      [BookingStatus.ONGOING]: "bg-emerald-50 text-emerald-700 border-emerald-200 animate-pulse",
      [BookingStatus.COMPLETED]: "bg-slate-100 text-slate-500 border-slate-200",
      [BookingStatus.CANCELLED]: "bg-red-50 text-red-700 border-red-200",
    };
    return (
      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${maps[status]}`}>
        {status.toUpperCase()}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Resource Booking Calendar</h3>
          <p className="text-xs text-slate-500">Reserve shared conference rooms, computing devices, and specialized hardware</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="px-4 py-2 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg flex items-center shadow-xs"
        >
          <Plus size={16} className="mr-2" />
          Book Device / Room
        </button>
      </div>

      {loading ? (
        <div className="text-center py-8 font-mono text-xs text-slate-400">SYNCING CALENDAR LOGS...</div>
      ) : error ? (
        <div className="p-4 bg-red-50 text-red-700 border border-red-200 rounded-xl font-mono text-xs">
          {error}
        </div>
      ) : bookings.length === 0 ? (
        <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl font-mono text-xs text-slate-400">
          No calendar bookings logged yet. Be the first to secure a resource.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {bookings.map((booking) => (
            <div key={booking.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono text-[9px] font-bold bg-primary/10 text-primary px-2 py-0.5 rounded-full uppercase">
                      {booking.assetTag}
                    </span>
                    <h4 className="font-bold text-slate-900 text-sm mt-1">{booking.assetName}</h4>
                  </div>
                  {getStatusLabel(booking.status)}
                </div>

                <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg text-xs space-y-2">
                  <div className="flex items-center text-slate-600 font-mono">
                    <Clock size={13} className="mr-2 text-slate-400" />
                    <span>FROM: {new Date(booking.startDate).toLocaleString()}</span>
                  </div>
                  <div className="flex items-center text-slate-600 font-mono">
                    <Clock size={13} className="mr-2 text-slate-400" />
                    <span>TO: {new Date(booking.endDate).toLocaleString()}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 bg-slate-50/50 p-2 rounded-md border border-slate-100">
                  <strong className="text-slate-800">Purpose:</strong> {booking.purpose || "Business Operations"}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center text-[10px] font-mono text-slate-500">
                <span>RESERVED BY: <strong className="text-slate-700">{booking.bookedByName}</strong></span>
                {booking.status === BookingStatus.UPCOMING && (
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleUpdateStatus(booking.id, BookingStatus.ONGOING)}
                      className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white rounded-md border border-emerald-200 transition-colors"
                    >
                      START
                    </button>
                    <button
                      onClick={() => handleUpdateStatus(booking.id, BookingStatus.CANCELLED)}
                      className="px-2 py-0.5 bg-red-50 hover:bg-red-600 text-red-700 hover:text-white rounded-md border border-red-200 transition-colors"
                    >
                      CANCEL
                    </button>
                  </div>
                )}
                {booking.status === BookingStatus.ONGOING && (
                  <button
                    onClick={() => handleUpdateStatus(booking.id, BookingStatus.COMPLETED)}
                    className="px-2 py-0.5 bg-slate-100 hover:bg-slate-700 text-slate-700 hover:text-white rounded-md border border-slate-200 transition-colors"
                  >
                    COMPLETE
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE BOOKING DIALOG */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-6 shadow-2xl animate-scale-in">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">Book Device / Room</h4>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleCreateBooking} className="mt-4 space-y-4">
              {modalError && (
                <div className="p-2.5 bg-red-50 text-red-600 border border-red-100 rounded-lg text-[10px] font-mono flex items-center">
                  <AlertCircle size={14} className="mr-1.5 shrink-0" />
                  {modalError}
                </div>
              )}

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Select Asset / Resource *</label>
                <select
                  value={selectedAsset}
                  onChange={(e) => setSelectedAsset(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                >
                  <option value="">Select Asset (Tag - Name)</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.tag} - {a.name} ({a.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Start Time *</label>
                  <input
                    type="datetime-local"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">End Time *</label>
                  <input
                    type="datetime-local"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Purpose / Context *</label>
                <textarea
                  rows={3}
                  placeholder="e.g. Boardroom presentation or specialized offsite photo shoot"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm"
              >
                CONFIRM CALENDAR BOOKING
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
