import React, { useMemo, useState } from 'react';
import { CalendarPlus, FileSpreadsheet, RotateCcw, Search } from 'lucide-react';
import { PostPublishStatus, ScheduledPostItem } from '../types/marketing';
import {
  createCalendarPostEvent,
  exportCampaignToGoogleSheet,
} from '../services/workspaceAuth';
import { WorkspaceConfirmRequest } from './WorkspaceConfirmModal';
import { useLanguage } from '../i18n/LanguageContext';

interface FeedStatusMonitorProps {
  posts: ScheduledPostItem[];
  brandName: string;
  workspaceConnected: boolean;
  accentHex: string;
  onReusePost: (item: ScheduledPostItem) => void;
  onRequestWorkspaceConfirm: (req: WorkspaceConfirmRequest) => void;
  onNotify: (msg: string, type?: 'info' | 'error' | 'success') => void;
}

export const FeedStatusMonitor: React.FC<FeedStatusMonitorProps> = ({
  posts,
  brandName,
  workspaceConnected,
  accentHex,
  onReusePost,
  onRequestWorkspaceConfirm,
  onNotify,
}) => {
  const { isBn, t, statusLabel, formatLabel } = useLanguage();
  const [filter, setFilter] = useState<'All' | PostPublishStatus>('All');
  const [search, setSearch] = useState('');

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      if (filter !== 'All' && p.status !== filter) return false;
      if (
        search.trim() &&
        !p.contentSummary.toLowerCase().includes(search.toLowerCase()) &&
        !p.format.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [posts, filter, search]);

  const counts = useMemo(() => {
    return {
      Scheduled: posts.filter((p) => p.status === 'Scheduled').length,
      Published: posts.filter((p) => p.status === 'Published').length,
      Failed: posts.filter((p) => p.status === 'Failed').length,
    };
  }, [posts]);

  const formatTimestamp = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(isBn ? 'bn-BD' : 'en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
            {t.feedMonitorTitle}
          </h1>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            <span>{counts.Scheduled} {statusLabel('Scheduled')}</span>
            <span aria-hidden="true">·</span>
            <span>{counts.Published} {statusLabel('Published')}</span>
            <span aria-hidden="true">·</span>
            <span>{counts.Failed} {statusLabel('Failed')}</span>
          </div>
        </div>

        {workspaceConnected && (
          <button
            type="button"
            onClick={() =>
              onRequestWorkspaceConfirm({
                title: t.exportSheetsModalTitle,
                description: `${t.exportSheetsModalDescPrefix} ${filteredPosts.length} ${t.exportSheetsModalDescSuffix}`,
                serviceName: 'Google Sheets',
                confirmLabel: t.exportSheetConfirm,
                onConfirm: async () => {
                  const rows = [
                    ['ID', 'Format', 'Status', 'Channel', 'Timestamp', 'Summary'],
                    ...filteredPosts.map((p) => [
                      p.id,
                      p.format,
                      p.status,
                      p.channel,
                      p.scheduledFor,
                      p.contentSummary,
                    ]),
                  ];
                  const sheet = await exportCampaignToGoogleSheet(
                    `${brandName} Feed Monitor`,
                    rows
                  );
                  onNotify(
                    isBn
                      ? `Google Sheets-এ এক্সপোর্ট সম্পন্ন (${sheet.spreadsheetId})।`
                      : `Exported to Google Sheets (${sheet.spreadsheetId}).`,
                    'success'
                  );
                },
              })
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>{t.exportSheetsBtn}</span>
          </button>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto no-scrollbar">
          {(['All', 'Scheduled', 'Published', 'Failed', 'Draft'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                filter === status
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {statusLabel(status)}
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.filterPostsPlaceholder}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
          />
        </div>
      </div>

      {/* Read-Only Overview Table (Desktop) & Card Deck (Mobile) */}
      {filteredPosts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {t.noMatchingPostsTitle}
          </p>
          <p className="text-xs text-slate-500">
            {t.noMatchingPostsDesc}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Clean Table */}
          <div className="hidden md:block rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/60">
                  <th className="py-3 px-4">{t.colStatus}</th>
                  <th className="py-3 px-4">{t.colFormatChannel}</th>
                  <th className="py-3 px-4">{t.colContentSummary}</th>
                  <th className="py-3 px-4">{t.colScheduleTime}</th>
                  <th className="py-3 px-4 text-right">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredPosts.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap font-semibold">
                      <span
                        className={
                          item.status === 'Published'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : item.status === 'Scheduled'
                            ? 'text-blue-600 dark:text-blue-400'
                            : item.status === 'Failed'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500'
                        }
                      >
                        [{statusLabel(item.status)}]
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 capitalize">
                        {formatLabel(item.format).label}
                      </div>
                      <div className="text-[11px] text-slate-500">{item.channel}</div>
                    </td>
                    <td className="py-3.5 px-4 max-w-sm">
                      <p className="text-slate-700 dark:text-slate-300 line-clamp-2">
                        {item.contentSummary}
                      </p>
                      {item.errorMessage && (
                        <p className="text-[11px] text-rose-600 mt-0.5">{item.errorMessage}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      <div>{formatTimestamp(item.scheduledFor)}</div>
                      {item.hitlApprovedBy && (
                        <div className="text-[11px] font-sans text-slate-400">
                          HITL: {item.hitlApprovedBy}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-2">
                        {workspaceConnected && (
                          <button
                            type="button"
                              onClick={() =>
                                onRequestWorkspaceConfirm({
                                  title: t.addCalendarModalTitle,
                                  description: isBn
                                    ? `${formatTimestamp(item.scheduledFor)} তারিখে "${item.brandName} (${formatLabel(item.format).label})"-এর জন্য ৩০ মিনিটের Calendar রিমাইন্ডার তৈরি হবে।`
                                    : `Creates a 30-minute Calendar reminder on ${formatTimestamp(
                                        item.scheduledFor
                                      )} for "${item.brandName} (${item.format})".`,
                                  serviceName: 'Google Calendar',
                                  confirmLabel: t.addCalendarConfirm,
                                  onConfirm: async () => {
                                    await createCalendarPostEvent({
                                      summary: `FB ${item.format.toUpperCase()}: ${item.brandName}`,
                                      description: item.fullContent,
                                      startIso: item.scheduledFor,
                                    });
                                    onNotify(
                                      isBn
                                        ? 'Google Calendar-এ ইভেন্ট সংযুক্ত হয়েছে।'
                                        : 'Synced event to Google Calendar.',
                                      'success'
                                    );
                                  },
                                })
                              }
                              title={t.addCalendarTitle}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <CalendarPlus className="w-3.5 h-3.5 text-blue-600" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onReusePost(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer"
                            style={{ color: accentHex }}
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{t.loadBtn}</span>
                          </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Deck */}
          <div className="md:hidden space-y-3">
            {filteredPosts.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold ${
                        item.status === 'Published'
                          ? 'text-emerald-600'
                          : item.status === 'Scheduled'
                          ? 'text-blue-600'
                          : item.status === 'Failed'
                          ? 'text-rose-600'
                          : 'text-slate-500'
                      }`}
                    >
                      [{statusLabel(item.status)}]
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium capitalize text-slate-700 dark:text-slate-300">
                      {formatLabel(item.format).label}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-slate-500">
                    {formatTimestamp(item.scheduledFor)}
                  </span>
                </div>

                <p className="text-sm text-slate-800 dark:text-slate-200 leading-snug">
                  {item.contentSummary}
                </p>

                {item.errorMessage && (
                  <p className="text-xs text-rose-600">{item.errorMessage}</p>
                )}

                <div className="flex items-center justify-between pt-1 text-xs text-slate-500">
                  <span>{item.channel}</span>
                  <button
                    type="button"
                    onClick={() => onReusePost(item)}
                    className="font-semibold hover:underline cursor-pointer"
                    style={{ color: accentHex }}
                  >
                    {t.loadInComposerBtn2}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
