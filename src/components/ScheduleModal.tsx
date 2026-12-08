import React, { useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, ShieldAlert, Sparkles, X } from 'lucide-react';
import { OPTIMAL_WINDOWS } from '../data/defaults';
import { ComplianceResult, PostDraft, ScheduledPostItem } from '../types/marketing';
import { useLanguage } from '../i18n/LanguageContext';

interface ScheduleModalProps {
  isOpen: boolean;
  mode: 'publish' | 'schedule' | 'draft';
  draft: PostDraft;
  brandName: string;
  compliance: ComplianceResult | null;
  accentHex: string;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    action: 'publish' | 'schedule' | 'draft';
    scheduledFor: string;
    channel: ScheduledPostItem['channel'];
    optimalWindowUsed: boolean;
    hitlApprovedBy: string;
  }) => Promise<void>;
}

function getDateString(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const SCHEDULE_TIME_OPTIONS = [
  '08:00',
  '09:00',
  '10:30',
  '12:30',
  '14:00',
  '16:00',
  '18:30',
  '20:00',
  '21:30',
  '22:30',
  '23:30',
];

function inferChannelForFormat(format: PostDraft['format']): ScheduledPostItem['channel'] {
  if (format === 'reels') return 'Facebook Reels';
  if (format === 'stories') return 'Facebook Stories';
  return 'Facebook Page';
}

export const ScheduleModal: React.FC<ScheduleModalProps> = ({
  isOpen,
  mode,
  draft,
  brandName,
  compliance,
  accentHex,
  submitting,
  onClose,
  onSubmit,
}) => {
  const { isBn, t, optimalWindowLabel } = useLanguage();
  const todayStr = getDateString(0);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedTime, setSelectedTime] = useState('18:30');
  const [optimalWindow, setOptimalWindow] = useState(true);
  const [channel, setChannel] = useState<ScheduledPostItem['channel']>(() =>
    inferChannelForFormat(draft.format)
  );
  const [hitlConfirmed, setHitlConfirmed] = useState(false);
  const [approverName, setApproverName] = useState(() => t.defaultApproverName);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    setApproverName((prev) => {
      if (!prev || prev === 'Marketing Lead' || prev === 'মার্কেটিং লিড') {
        return t.defaultApproverName;
      }
      return prev;
    });
  }, [t.defaultApproverName]);

  useEffect(() => {
    if (!isOpen) return;
    setHitlConfirmed(false);
    setValidationError('');
    setChannel(inferChannelForFormat(draft.format));

    const currentToday = getDateString(0);
    const defaultSlot = new Date(`${currentToday}T18:30:00`);
    if (defaultSlot.getTime() > Date.now()) {
      setSelectedDate(currentToday);
      setSelectedTime('18:30');
    } else {
      const nextTodaySlot = SCHEDULE_TIME_OPTIONS.find(
        (tSlot) => new Date(`${currentToday}T${tSlot}:00`).getTime() > Date.now()
      );
      if (nextTodaySlot) {
        setSelectedDate(currentToday);
        setSelectedTime(nextTodaySlot);
      } else {
        setSelectedDate(getDateString(1));
        setSelectedTime('10:30');
      }
    }
  }, [isOpen, draft.format]);

  const isPastSelection = useMemo(() => {
    if (mode !== 'schedule') return false;
    const candidate = new Date(`${selectedDate}T${selectedTime}:00`);
    if (Number.isNaN(candidate.getTime())) return true;
    return candidate.getTime() <= Date.now();
  }, [mode, selectedDate, selectedTime]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    setValidationError('');
    if (mode === 'schedule' && isPastSelection) {
      setValidationError(t.pastTimeValidation);
      return;
    }
    if ((mode === 'publish' || mode === 'schedule') && !hitlConfirmed) {
      setValidationError(t.hitlRequiredValidation);
      return;
    }

    const candidateDate = new Date(`${selectedDate}T${selectedTime}:00`);
    const scheduledIso =
      mode === 'schedule' && !Number.isNaN(candidateDate.getTime())
        ? candidateDate.toISOString()
        : new Date().toISOString();

    await onSubmit({
      action: mode,
      scheduledFor: scheduledIso,
      channel,
      optimalWindowUsed: optimalWindow,
      hitlApprovedBy: hitlConfirmed ? approverName.trim() || t.defaultApproverName : '',
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5" style={{ color: accentHex }} />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {mode === 'publish'
                ? t.modalPublishTitle
                : mode === 'schedule'
                ? t.modalScheduleTitle
                : t.modalDraftTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Target Channel */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t.destinationChannelLabel}
            </label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as ScheduledPostItem['channel'])}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="Facebook Page">
                {isBn ? `ফেসবুক পেজ (${brandName})` : `Facebook Page (${brandName})`}
              </option>
              <option value="Meta Ads Manager">
                {isBn ? 'মেটা অ্যাডস ম্যানেজার' : 'Meta Ads Manager'}
              </option>
              <option value="Facebook Reels">
                {isBn ? 'ফেসবুক রিলস' : 'Facebook Reels'}
              </option>
              <option value="Facebook Stories">
                {isBn ? 'ফেসবুক স্টোরিজ' : 'Facebook Stories'}
              </option>
            </select>
          </div>

          {/* Date-Time Picker (blocks past dates) */}
          {mode === 'schedule' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.publishDateLabel}
                  </label>
                  <input
                    type="date"
                    min={todayStr}
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {t.publishTimeLabel}
                  </label>
                  <select
                    value={selectedTime}
                    onChange={(e) => setSelectedTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm tabular-nums"
                  >
                    {SCHEDULE_TIME_OPTIONS.map((tOpt) => (
                      <option key={tOpt} value={tOpt}>
                        {tOpt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Optimal Engagement Window Toggle */}
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
                <label className="flex items-center justify-between cursor-pointer">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>{t.optimalWindowLabel}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={optimalWindow}
                    onChange={(e) => setOptimalWindow(e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                </label>

                {optimalWindow && (
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {OPTIMAL_WINDOWS.map((w) => {
                      const localizedWin = optimalWindowLabel(w.time, w.label, w.engagementLift);
                      return (
                        <button
                          key={w.time}
                          type="button"
                          onClick={() => setSelectedTime(w.time)}
                          className={`p-2 rounded-lg border text-left cursor-pointer ${
                            selectedTime === w.time
                              ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                          }`}
                        >
                          <p className="text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100">
                            {w.time}
                          </p>
                          <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                            {localizedWin.lift}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {isPastSelection && (
                <p className="text-xs text-rose-600 font-medium">
                  {t.pastTimeWarning}
                </p>
              )}
            </div>
          )}

          {/* HITL Compliance & Human Approval Gateway */}
          {mode !== 'draft' && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold">
                {compliance?.status === 'PASS' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-amber-500" />
                )}
                <span className="text-slate-900 dark:text-slate-100">
                  {t.complianceGateLabel}{' '}
                  {compliance ? `${compliance.status} (${compliance.sentiment})` : t.notScannedYet}
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-slate-500">
                  {t.reviewerNameLabel}
                </label>
                <input
                  type="text"
                  value={approverName}
                  onChange={(e) => setApproverName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hitlConfirmed}
                  onChange={(e) => setHitlConfirmed(e.target.checked)}
                  className="w-4 h-4 mt-0.5 rounded"
                />
                <span>
                  {t.hitlCheckboxPrefix} {channel}.
                </span>
              </label>
            </div>
          )}

          {validationError && (
            <p className="text-xs font-medium text-rose-600">{validationError}</p>
          )}
        </div>

        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
          >
            {t.cancelBtn}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={submitting}
            style={{ backgroundColor: accentHex }}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            {submitting
              ? t.processingBtn
              : mode === 'publish'
              ? t.approvePublishBtn
              : mode === 'schedule'
              ? t.approveScheduleBtn
              : t.saveDraftBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
