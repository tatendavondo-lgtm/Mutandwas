import React, { useState, useEffect } from 'react';
import { Guest, RSVPStatus } from '../types/wedding';
import { updateGuestRecord, deleteGuestRecord } from '../services/weddingStorage';

interface EditGuestModalProps {
  guest: Guest | null;
  allGuests: Guest[];
  isOpen: boolean;
  onClose: () => void;
  onGuestUpdated: (guest: Guest) => void;
  onGuestDeleted: (guestId: string) => void;
}

export const EditGuestModal: React.FC<EditGuestModalProps> = ({
  guest,
  allGuests,
  isOpen,
  onClose,
  onGuestUpdated,
  onGuestDeleted,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [rsvpStatus, setRsvpStatus] = useState<RSVPStatus>('accepted');
  const [partySize, setPartySize] = useState(1);
  const [confirmedHeadcount, setConfirmedHeadcount] = useState(1);
  const [plusOneName, setPlusOneName] = useState('');
  const [dietary, setDietary] = useState('None');
  const [songRequest, setSongRequest] = useState('');
  const [notes, setNotes] = useState('');
  const [ticketCode, setTicketCode] = useState('');
  const [isVIP, setIsVIP] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!isOpen || !guest) return;
    setName(guest.name || '');
    setEmail(guest.email || '');
    setPhone(guest.phone || '');
    setRsvpStatus(guest.rsvpStatus);
    setPartySize(guest.partySize || 1);
    setConfirmedHeadcount(guest.confirmedHeadcount ?? (guest.rsvpStatus === 'accepted' ? 1 : 0));
    setPlusOneName(guest.plusOneName || '');
    setDietary(guest.dietaryRequirements || 'None');
    setSongRequest(guest.songRequest || '');
    setNotes(guest.notes || '');
    setTicketCode(guest.ticketCode || '');
    setIsVIP(Boolean(guest.isVIP));
    setErrorMsg('');
    setIsSaving(false);
    setIsDeleting(false);
  }, [isOpen, guest]);

  if (!isOpen || !guest) return null;

  const handleStatusChange = (nextStatus: RSVPStatus) => {
    setRsvpStatus(nextStatus);
    if (nextStatus === 'accepted') {
      if (confirmedHeadcount <= 0) {
        setConfirmedHeadcount(Math.max(1, partySize));
      }
    } else {
      setConfirmedHeadcount(0);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanCode = ticketCode.trim();
    if (!cleanCode) {
      setErrorMsg('4-digit pass code is required.');
      return;
    }

    const codeCollision = allGuests.find(
      (g) => g.id !== guest.id && g.ticketCode.trim().toUpperCase() === cleanCode.toUpperCase()
    );
    if (codeCollision) {
      setErrorMsg(`Pass code "${cleanCode}" is already assigned to ${codeCollision.name || 'another guest'}.`);
      return;
    }

    if (rsvpStatus !== 'pending' && !name.trim()) {
      setErrorMsg('Guest name is required for accepted or declined RSVPs.');
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateGuestRecord(guest.id, {
        name: name.trim(),
        email:
          email.trim() ||
          (name.trim()
            ? `${name.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || 'guest'}@rsvp.wedding`
            : ''),
        phone: phone.trim(),
        rsvpStatus,
        partySize,
        confirmedHeadcount: rsvpStatus === 'accepted' ? Math.max(1, confirmedHeadcount) : 0,
        plusOneName: plusOneName.trim(),
        dietaryRequirements: dietary.trim() || 'None',
        songRequest: songRequest.trim(),
        notes: notes.trim(),
        ticketCode: cleanCode,
        isVIP,
      });

      if (!updated) {
        setErrorMsg('Could not locate guest record to update.');
        setIsSaving(false);
        return;
      }

      onGuestUpdated(updated);
      onClose();
    } catch (err) {
      console.error('Failed to update guest:', err);
      setErrorMsg('Failed to save changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    const label = guest.name || `token ${guest.inviteCode}`;
    if (!confirm(`Permanently delete guest "${label}" (Pass ${guest.ticketCode}) from the guest list and database?`)) {
      return;
    }
    setIsDeleting(true);
    try {
      await deleteGuestRecord(guest.id);
      onGuestDeleted(guest.id);
      onClose();
    } catch (err) {
      console.error('Failed to delete guest:', err);
      setErrorMsg('Failed to delete guest. Please try again.');
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-stone-200 rounded-2xl shadow-xl max-w-lg w-full p-6 sm:p-8 space-y-5 relative my-8 max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-stone-400 hover:text-stone-700 text-sm cursor-pointer"
          aria-label="Close edit modal"
        >
          ✕
        </button>

        <div className="space-y-1">
          <span className="text-[10px] font-mono uppercase tracking-widest text-stone-500">
            Pass Code #{guest.ticketCode} · {guest.inviteCode}
          </span>
          <h2 className="font-serif text-2xl font-semibold text-stone-900">
            Edit Guest Record
          </h2>
          <p className="text-xs text-stone-500">
            Update guest details, RSVP status, or seat count. Changes sync immediately to Supabase.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700">
                Guest Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Guest full name"
                className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-600"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700">
                Phone / WhatsApp
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone number"
                className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700">
                Email
              </label>
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email address"
                className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-600"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700">
                4-Digit Gate Pass Code
              </label>
              <input
                type="text"
                value={ticketCode}
                onChange={(e) => setTicketCode(e.target.value)}
                maxLength={8}
                className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs font-mono font-bold text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700">
                RSVP Status
              </label>
              <select
                value={rsvpStatus}
                onChange={(e) => handleStatusChange(e.target.value as RSVPStatus)}
                className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-2 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-600 cursor-pointer"
              >
                <option value="accepted">Accepted</option>
                <option value="declined">Declined</option>
                <option value="pending">Pending</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700">
                Confirmed Seats
              </label>
              <select
                value={confirmedHeadcount}
                disabled={rsvpStatus !== 'accepted'}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setConfirmedHeadcount(val);
                  if (val > partySize) setPartySize(val);
                }}
                className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-2 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-600 disabled:opacity-50 cursor-pointer"
              >
                {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Seat' : 'Seats'}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700">
                Max Allowed Size
              </label>
              <select
                value={partySize}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setPartySize(val);
                  if (confirmedHeadcount > val) setConfirmedHeadcount(val);
                }}
                className="w-full bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-2 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-600 cursor-pointer"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Seat' : 'Seats'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700">
              VIP Status
            </label>
            <button
              type="button"
              onClick={() => setIsVIP(!isVIP)}
              className={`w-full py-2 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer text-center ${
                isVIP
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100'
              }`}
            >
              {isVIP ? '★ VIP Guest' : 'Standard Guest'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700">
                Plus-One Name (Optional)
              </label>
              <input
                type="text"
                value={plusOneName}
                onChange={(e) => setPlusOneName(e.target.value)}
                placeholder="Plus-one full name"
                className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-600"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700">
                Dietary Requirements
              </label>
              <input
                type="text"
                value={dietary}
                onChange={(e) => setDietary(e.target.value)}
                placeholder="None"
                className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-600"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700">
              Song Request (Optional)
            </label>
            <input
              type="text"
              value={songRequest}
              onChange={(e) => setSongRequest(e.target.value)}
              placeholder="Song title / artist"
              className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-600"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700">
              Notes / Message (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Guest note or message"
              className="w-full bg-stone-50 border border-stone-200 rounded-lg px-3 py-2 text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-600 resize-none"
            />
          </div>

          <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100">
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting || isSaving}
              className="px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {isDeleting ? 'Deleting...' : 'Delete Guest'}
            </button>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving || isDeleting}
                className="px-4 py-2 text-xs font-medium text-stone-600 hover:text-stone-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || isDeleting}
                className="px-5 py-2 text-xs font-semibold text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors cursor-pointer shadow-xs disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
