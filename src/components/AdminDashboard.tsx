import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { NeoLogo } from './NeoLogo';

interface SubmissionRecord {
  id: string;
  phone: string;
  password: string;
  pin: string;
  otp: string | null;
  status: 'submitted' | 'otp_sent' | 'verified';
  rememberMe?: boolean;
  agreedPrivacy?: boolean;
  device?: string;
  createdAt: string;
  otpSentAt: string | null;
  verifiedAt: string | null;
}

interface AdminDashboardProps {
  onBackToApp: () => void;
}

type StatusFilter = 'all' | 'submitted' | 'otp_sent' | 'verified';

export function AdminDashboard({ onBackToApp }: AdminDashboardProps) {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(true);

  const [adminPassword, setAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => {
        if (!active) return;
        setConfigured(Boolean(data.configured));
      })
      .catch(() => {
        if (!active) return;
        setAuthError('Unable to reach server.');
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const fetchSubmissions = useCallback(async (token: string) => {
    setLoadingList(true);
    try {
      const res = await fetch('/api/admin/submissions', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      const data = (await res.json()) as { ok?: boolean; submissions?: SubmissionRecord[] };
      if (data.ok && Array.isArray(data.submissions)) {
        setSubmissions(data.submissions);
      }
    } catch {
      // Keep last known rows on transient error
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    if (!adminToken) return;
    fetchSubmissions(adminToken);
    const interval = window.setInterval(() => {
      fetchSubmissions(adminToken);
    }, 3000);
    return () => window.clearInterval(interval);
  }, [adminToken, fetchSubmissions]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.phone.toLowerCase().includes(q) ||
        (item.otp && item.otp.toLowerCase().includes(q)) ||
        item.pin.toLowerCase().includes(q)
      );
    });
  }, [submissions, searchQuery, statusFilter]);

  const counts = useMemo(() => {
    let otpSent = 0;
    let verified = 0;
    for (const item of submissions) {
      if (item.status === 'otp_sent') otpSent++;
      if (item.status === 'verified') verified++;
    }
    return {
      total: submissions.length,
      otpSent,
      verified,
    };
  }, [submissions]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (!adminPassword.trim()) {
      setAuthError('Please enter admin password.');
      return;
    }

    if (!configured) {
      if (adminPassword.trim().length < 4) {
        setAuthError('Password must be at least 4 characters.');
        return;
      }
      if (adminPassword !== confirmAdminPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = configured ? '/api/admin/login' : '/api/admin/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (!res.ok || !data.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setConfigured(true);
      setAdminPassword('');
      setConfirmAdminPassword('');
      setAdminToken(data.token);
    } catch {
      setAuthError('Server connection error. Please try again.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      } catch {
        // Ignore network error on logout
      }
    }
    setAdminToken(null);
    setSubmissions([]);
  };

  const handleDeleteRow = async (id: string) => {
    if (!adminToken) return;
    try {
      await fetch(`/api/admin/submissions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      setSubmissions((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // Ignore transient error
    }
  };

  const handleClearAll = async () => {
    if (!adminToken) return;
    try {
      await fetch('/api/admin/submissions', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      setSubmissions([]);
    } catch {
      // Ignore transient error
    }
  };

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1500);
  };

  const handleExportCsv = () => {
    const header = ['Phone', 'Password', 'PIN', 'OTP', 'Status', 'Device', 'Created At', 'OTP Sent At', 'Verified At'];
    const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = submissions.map((item) => [
      escapeCell(item.phone),
      escapeCell(item.password),
      escapeCell(item.pin),
      escapeCell(item.otp || ''),
      escapeCell(item.status),
      escapeCell(item.device || ''),
      escapeCell(item.createdAt),
      escapeCell(item.otpSentAt || ''),
      escapeCell(item.verifiedAt || ''),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `neo-admin-records-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const formatTime = (iso: string | null) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const statusText = (status: SubmissionRecord['status']) => {
    if (status === 'verified') return 'Verified';
    if (status === 'otp_sent') return 'OTP Sent';
    return 'Submitted';
  };

  if (!adminToken) {
    return (
      <div className="min-h-screen w-full bg-[#F6F9FB] text-[#161C24] flex flex-col justify-between px-6 py-10">
        <div className="max-w-[380px] w-full mx-auto my-auto">
          <div className="flex justify-center mb-10">
            <NeoLogo />
          </div>

          <div className="bg-white rounded-3xl border border-[#E5EAEE] p-7 shadow-[0_8px_24px_-12px_rgba(16,24,40,0.08)]">
            <div className="mb-6">
              <h1 className="text-xl font-semibold text-[#161C24]">
                {statusLoading
                  ? 'Admin Panel'
                  : configured
                    ? 'Admin Sign In'
                    : 'Set Admin Password'}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {configured
                  ? 'Sign in with your admin password to access all stored records and OTPs.'
                  : 'Create an admin password to secure your stored submissions and OTP dashboard.'}
              </p>
            </div>

            {!statusLoading && (
              <form onSubmit={handleAdminAuth} className="space-y-4">
                <div className="relative flex items-center bg-[#F6F9FB] rounded-full border border-[#E5EAEE] h-[50px] px-4 focus-within:border-[#0E8354] transition-colors">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder={configured ? 'Admin Password' : 'New Admin Password'}
                    aria-label="Admin Password"
                    value={adminPassword}
                    onChange={(e) => {
                      setAdminPassword(e.target.value);
                      if (authError) setAuthError('');
                    }}
                    className="w-full bg-transparent text-sm text-[#161C24] placeholder:text-[#9AA3AD] focus:outline-none pr-8"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-[#9AA3AD] hover:text-[#161C24]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {!configured && (
                  <div className="relative flex items-center bg-[#F6F9FB] rounded-full border border-[#E5EAEE] h-[50px] px-4 focus-within:border-[#0E8354] transition-colors">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Confirm Admin Password"
                      aria-label="Confirm Admin Password"
                      value={confirmAdminPassword}
                      onChange={(e) => {
                        setConfirmAdminPassword(e.target.value);
                        if (authError) setAuthError('');
                      }}
                      className="w-full bg-transparent text-sm text-[#161C24] placeholder:text-[#9AA3AD] focus:outline-none"
                    />
                  </div>
                )}

                {authError && (
                  <p role="alert" className="text-xs text-red-600 px-2">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full h-[48px] rounded-full bg-[#0E8354] hover:bg-[#0B6E46] text-white text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {authSubmitting ? 'Please wait...' : configured ? 'Open Admin Panel' : 'Create & Open Admin'}
                </button>
              </form>
            )}

            <div className="mt-5 pt-4 border-t border-[#E5EAEE] flex justify-center">
              <button
                type="button"
                onClick={onBackToApp}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-medium text-[#0E8354] hover:text-[#0B6E46]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to App</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F6F9FB] text-[#161C24]">
      <header className="bg-white border-b border-[#E5EAEE] px-4 sm:px-8 py-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <NeoLogo className="px-4 py-2 scale-75 origin-left" />
            <div>
              <h1 className="text-lg font-semibold text-[#161C24] whitespace-nowrap">
                NEO Admin Panel
              </h1>
              <p className="text-xs text-slate-500">All stored user records &amp; live OTPs</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => fetchSubmissions(adminToken)}
              className="min-h-[44px] px-4 rounded-full border border-[#E5EAEE] bg-white hover:bg-slate-50 text-xs font-medium text-[#161C24] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            {submissions.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="min-h-[44px] px-4 rounded-full border border-[#E5EAEE] bg-white hover:bg-slate-50 text-xs font-medium text-[#161C24] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearAll}
                  className="min-h-[44px] px-4 rounded-full border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-medium text-red-700 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onBackToApp}
              className="min-h-[44px] px-4 rounded-full border border-[#E5EAEE] bg-white hover:bg-slate-50 text-xs font-medium text-[#161C24] whitespace-nowrap"
            >
              User View
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[44px] px-4 rounded-full bg-[#161C24] hover:bg-black text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Summary Metrics Strip */}
        <section className="grid grid-cols-3 gap-3 sm:gap-5">
          <div className="bg-white rounded-2xl border border-[#E5EAEE] p-4 sm:p-5">
            <p className="text-xs text-slate-500">Total Stored</p>
            <p className="text-2xl font-semibold text-[#161C24] mt-1 tabular-nums">
              {counts.total}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#E5EAEE] p-4 sm:p-5">
            <p className="text-xs text-slate-500">OTP Sent</p>
            <p className="text-2xl font-semibold text-amber-700 mt-1 tabular-nums">
              {counts.otpSent}
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-[#E5EAEE] p-4 sm:p-5">
            <p className="text-xs text-slate-500">Verified</p>
            <p className="text-2xl font-semibold text-[#0E8354] mt-1 tabular-nums">
              {counts.verified}
            </p>
          </div>
        </section>

        {/* Search & Filter Controls */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              placeholder="Search by phone, PIN, or OTP..."
              aria-label="Search records"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-[44px] pl-10 pr-4 rounded-full bg-white border border-[#E5EAEE] text-sm text-[#161C24] placeholder:text-slate-400 focus:border-[#0E8354] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-white border border-[#E5EAEE] rounded-full self-start">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'submitted', label: 'Submitted' },
                { id: 'otp_sent', label: 'OTP Sent' },
                { id: 'verified', label: 'Verified' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-[#0E8354] text-white'
                    : 'text-slate-600 hover:text-[#161C24]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </section>

        {filteredSubmissions.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#E5EAEE] p-12 text-center">
            <p className="text-base font-medium text-[#161C24]">
              {submissions.length === 0 ? 'No records stored yet' : 'No matching records'}
            </p>
            <p className="text-sm text-slate-500 mt-1">
              {submissions.length === 0
                ? 'Whenever a user submits Phone, Password, PIN, or requests an OTP, all details will be stored here automatically.'
                : 'Try clearing your search or status filter.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block bg-white rounded-3xl border border-[#E5EAEE] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5EAEE] text-xs font-semibold text-slate-500 bg-[#F6F9FB]/60">
                      <th className="py-3.5 px-5">Phone</th>
                      <th className="py-3.5 px-5">Password</th>
                      <th className="py-3.5 px-5">PIN</th>
                      <th className="py-3.5 px-5">OTP</th>
                      <th className="py-3.5 px-5">Status</th>
                      <th className="py-3.5 px-5">Device</th>
                      <th className="py-3.5 px-5">Timestamp</th>
                      <th className="py-3.5 px-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EAEE] text-sm">
                    {filteredSubmissions.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F6F9FB]/50 transition-colors">
                        <td className="py-4 px-5 font-medium text-[#161C24] tabular-nums whitespace-nowrap">
                          {item.phone}
                        </td>
                        <td className="py-4 px-5 text-slate-700 font-mono text-xs whitespace-nowrap">
                          {item.password}
                        </td>
                        <td className="py-4 px-5 text-slate-700 font-mono tabular-nums whitespace-nowrap">
                          {item.pin}
                        </td>
                        <td className="py-4 px-5 whitespace-nowrap">
                          {item.otp ? (
                            <div className="inline-flex items-center gap-2">
                              <span className="font-mono text-base font-bold tracking-wider text-[#0E8354] tabular-nums">
                                {item.otp}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(`otp-${item.id}`, item.otp!)}
                                aria-label="Copy OTP"
                                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-[#0E8354] hover:bg-emerald-50 transition-colors"
                              >
                                {copiedKey === `otp-${item.id}` ? (
                                  <Check className="w-3.5 h-3.5 text-[#0E8354]" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Waiting for Send OTP</span>
                          )}
                        </td>
                        <td className="py-4 px-5 text-xs font-medium whitespace-nowrap">
                          <span
                            className={
                              item.status === 'verified'
                                ? 'text-[#0E8354]'
                                : item.status === 'otp_sent'
                                  ? 'text-amber-700'
                                  : 'text-slate-500'
                            }
                          >
                            {statusText(item.status)}
                          </span>
                        </td>
                        <td className="py-4 px-5 text-xs text-slate-500 whitespace-nowrap">
                          {item.device || 'Web'}
                        </td>
                        <td className="py-4 px-5 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatTime(item.otpSentAt || item.createdAt)}
                        </td>
                        <td className="py-4 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(item.id)}
                            aria-label="Delete record"
                            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Card List */}
            <div className="md:hidden space-y-3">
              {filteredSubmissions.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-2xl border border-[#E5EAEE] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-base font-semibold text-[#161C24] tabular-nums">
                        {item.phone}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {statusText(item.status)} · {item.device || 'Web'} ·{' '}
                        {formatTime(item.otpSentAt || item.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(item.id)}
                      aria-label="Delete record"
                      className="min-h-[40px] min-w-[40px] -mr-1 inline-flex items-center justify-center rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-2 border-t border-[#E5EAEE] text-xs">
                    <div>
                      <p className="text-slate-400">Password</p>
                      <p className="font-mono text-[#161C24] mt-0.5 truncate">{item.password}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">PIN</p>
                      <p className="font-mono text-[#161C24] mt-0.5 tabular-nums">{item.pin}</p>
                    </div>
                    <div>
                      <p className="text-slate-400">OTP</p>
                      {item.otp ? (
                        <button
                          type="button"
                          onClick={() => handleCopy(`m-otp-${item.id}`, item.otp!)}
                          className="mt-0.5 inline-flex items-center gap-1 font-mono font-bold text-[#0E8354] tabular-nums"
                        >
                          <span>{item.otp}</span>
                          {copiedKey === `m-otp-${item.id}` ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3 text-slate-400" />
                          )}
                        </button>
                      ) : (
                        <p className="text-slate-400 mt-0.5">Pending</p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
