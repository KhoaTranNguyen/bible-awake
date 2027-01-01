import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { isAwsConfigured } from '../lib/awsAuth';
import { awsApi, isAwsApiConfigured } from '../lib/apiClient';
import {
  DEFAULT_YOUTH_GROUP_NAMES,
  YOUTH_GROUP_KEYS,
  formatYouthGroupLabel,
  useYouthGroupStore,
  type YouthGroupKey,
} from '../lib/youthGroups';

type SortKey =
  | 'displayName'
  | 'role'
  | 'youthGroup'
  | 'birthday'
  | 'completedLessons'
  | 'lastActiveAt';
type SortDir = 'asc' | 'desc';

const ROLE_RANK: Record<LearnerDirectoryRow['role'], number> = {
  admin: 0,
  mod: 1,
  learner: 2,
};

function escapeCsvCell(value: string | number): string {
  const raw = String(value ?? '');
  const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export interface LearnerDirectoryRow {
  email: string;
  displayName: string;
  lastName: string;
  firstName: string;
  birthday: string;
  youthGroup: string;
  role: 'admin' | 'mod' | 'learner';
  onboardingCompleted: boolean;
  completedLessons: number;
  progressCount: number;
  lastActiveAt: string | null;
}

const useRemoteLearners = isAwsConfigured && isAwsApiConfigured;

const LOCAL_PREVIEW_LEARNERS: LearnerDirectoryRow[] = [
  {
    email: 'hocvien.a@gmail.com',
    displayName: 'Nguyễn Minh An',
    lastName: 'Nguyễn Minh',
    firstName: 'An',
    birthday: '2002-05-14',
    youthGroup: 'A',
    role: 'learner',
    onboardingCompleted: true,
    completedLessons: 2,
    progressCount: 4,
    lastActiveAt: new Date().toISOString(),
  },
  {
    email: 'hocvien.b@gmail.com',
    displayName: 'Trần Gia Bảo',
    lastName: 'Trần Gia',
    firstName: 'Bảo',
    birthday: '2000-11-02',
    youthGroup: 'B',
    role: 'learner',
    onboardingCompleted: true,
    completedLessons: 1,
    progressCount: 2,
    lastActiveAt: new Date(Date.now() - 86_400_000).toISOString(),
  },
];

function formatShortDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatBirthday(iso: string): string {
  if (!iso) return '—';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function LearnersPanel({
  isAdmin = false,
  currentEmail = '',
}: {
  isAdmin?: boolean;
  currentEmail?: string;
}) {
  const [rows, setRows] = useState<LearnerDirectoryRow[]>(
    useRemoteLearners ? [] : LOCAL_PREVIEW_LEARNERS,
  );
  const [loading, setLoading] = useState(useRemoteLearners);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const groupNames = useYouthGroupStore((s) => s.names);
  const setGroupNames = useYouthGroupStore((s) => s.setNames);
  const hydrateGroups = useYouthGroupStore((s) => s.hydrateFromRemote);

  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 'A' | 'B' | 'C' | 'D' | 'none'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('lastActiveAt');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [editingGroups, setEditingGroups] = useState(false);
  const [groupDraft, setGroupDraft] = useState<Record<YouthGroupKey, string>>(groupNames);
  const [savingGroups, setSavingGroups] = useState(false);
  const [editing, setEditing] = useState<LearnerDirectoryRow | null>(null);
  const [editLastName, setEditLastName] = useState('');
  const [editFirstName, setEditFirstName] = useState('');
  const [editBirthday, setEditBirthday] = useState('');
  const [editGroup, setEditGroup] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<LearnerDirectoryRow | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const openEdit = (row: LearnerDirectoryRow) => {
    setEditing(row);
    setEditLastName(row.lastName ?? '');
    setEditFirstName(row.firstName ?? '');
    setEditBirthday(row.birthday ?? '');
    setEditGroup(row.youthGroup ?? '');
    setError(null);
    setNotice(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || saving) return;
    setSaving(true);
    setError(null);
    try {
      const lastName = editLastName.trim();
      const firstName = editFirstName.trim();
      const youthGroup = editGroup.trim();
      const payload = {
        lastName,
        firstName,
        birthday: editBirthday.trim(),
        youthGroup,
        onboardingCompleted: Boolean(lastName && firstName && youthGroup),
      };
      const computedName =
        `${payload.lastName} ${payload.firstName}`.trim() ||
        editing.displayName ||
        editing.email.split('@')[0];

      if (useRemoteLearners) {
        const updated = await awsApi.updateLearner(editing.email, payload);
        setRows((prev) =>
          prev.map((r) =>
            r.email === editing.email
              ? {
                  ...r,
                  lastName: updated.lastName,
                  firstName: updated.firstName,
                  displayName: updated.displayName,
                  birthday: updated.birthday,
                  youthGroup: updated.youthGroup,
                  onboardingCompleted: updated.onboardingCompleted,
                  lastActiveAt: updated.updatedAt,
                }
              : r,
          ),
        );
      } else {
        setRows((prev) =>
          prev.map((r) =>
            r.email === editing.email
              ? {
                  ...r,
                  ...payload,
                  displayName: computedName,
                  lastActiveAt: new Date().toISOString(),
                }
              : r,
          ),
        );
      }
      setNotice(`Đã cập nhật hồ sơ của ${computedName}.`);
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ học viên.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleting || deletingBusy) return;
    setDeletingBusy(true);
    setError(null);
    try {
      if (useRemoteLearners) {
        await awsApi.deleteLearner(deleting.email);
      }
      setRows((prev) => prev.filter((r) => r.email !== deleting.email));
      setNotice(`Đã xóa tài khoản ${deleting.email}.`);
      setDeleting(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xóa tài khoản.');
    } finally {
      setDeletingBusy(false);
    }
  };

  const fetchLearners = useCallback(async () => {
    if (!useRemoteLearners) return;
    setLoading(true);
    setError(null);
    try {
      const res = await awsApi.listLearners();
      setRows(res.learners ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không tải được danh sách học viên từ DynamoDB.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLearners();
    hydrateGroups();
  }, [fetchLearners, hydrateGroups]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'completedLessons' || key === 'lastActiveAt' ? 'desc' : 'asc');
    }
  };

  const openGroupEditor = () => {
    setGroupDraft({ ...groupNames });
    setEditingGroups(true);
    setError(null);
    setNotice(null);
  };

  const handleSaveGroupNames = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingGroups) return;
    setSavingGroups(true);
    setError(null);
    const cleaned: Record<YouthGroupKey, string> = {
      A: groupDraft.A.trim().slice(0, 40) || DEFAULT_YOUTH_GROUP_NAMES.A,
      B: groupDraft.B.trim().slice(0, 40) || DEFAULT_YOUTH_GROUP_NAMES.B,
      C: groupDraft.C.trim().slice(0, 40) || DEFAULT_YOUTH_GROUP_NAMES.C,
      D: groupDraft.D.trim().slice(0, 40) || DEFAULT_YOUTH_GROUP_NAMES.D,
    };
    try {
      if (useRemoteLearners) {
        const res = await awsApi.saveYouthGroups(cleaned);
        setGroupNames(res.groups);
      } else {
        setGroupNames(cleaned);
      }
      setNotice('Đã cập nhật tên các nhóm.');
      setEditingGroups(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu tên nhóm.');
    } finally {
      setSavingGroups(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (groupFilter === 'none' && r.youthGroup) return false;
      if (groupFilter !== 'all' && groupFilter !== 'none' && r.youthGroup !== groupFilter) {
        return false;
      }
      if (!q) return true;
      const gLabel = formatYouthGroupLabel(r.youthGroup, groupNames);
      return `${r.displayName} ${r.email} ${r.youthGroup} ${gLabel}`.toLowerCase().includes(q);
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'displayName') {
        return a.displayName.localeCompare(b.displayName, 'vi') * dir;
      }
      if (sortKey === 'role') {
        return (ROLE_RANK[a.role] - ROLE_RANK[b.role]) * dir;
      }
      if (sortKey === 'youthGroup') {
        if (!a.youthGroup && !b.youthGroup) return 0;
        if (!a.youthGroup) return 1;
        if (!b.youthGroup) return -1;
        return (
          formatYouthGroupLabel(a.youthGroup, groupNames).localeCompare(
            formatYouthGroupLabel(b.youthGroup, groupNames),
            'vi',
          ) * dir
        );
      }
      if (sortKey === 'birthday') {
        if (!a.birthday && !b.birthday) return 0;
        if (!a.birthday) return 1;
        if (!b.birthday) return -1;
        return a.birthday.localeCompare(b.birthday) * dir;
      }
      if (sortKey === 'completedLessons') {
        return (a.completedLessons - b.completedLessons) * dir;
      }
      // lastActiveAt
      if (!a.lastActiveAt && !b.lastActiveAt) return 0;
      if (!a.lastActiveAt) return 1;
      if (!b.lastActiveAt) return -1;
      return a.lastActiveAt.localeCompare(b.lastActiveAt) * dir;
    });
  }, [rows, query, groupFilter, groupNames, sortKey, sortDir]);

  const handleExportCsv = () => {
    const headers = ['Họ và tên', 'Email', 'Vai trò', 'Nhóm', 'Ngày sinh', 'Bài xong', 'Cập nhật'];
    const csvRows = filtered.map((r) => [
      r.displayName,
      r.email,
      r.role === 'admin' ? 'Admin' : r.role === 'mod' ? 'Mod' : 'Học viên',
      r.youthGroup ? formatYouthGroupLabel(r.youthGroup, groupNames) : '',
      r.birthday ? formatBirthday(r.birthday) : '',
      r.completedLessons,
      formatShortDate(r.lastActiveAt),
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...csvRows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hoc-vien-bible-awake-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown size={11} className="opacity-40" />;
    return sortDir === 'asc' ? (
      <ArrowUp size={11} style={{ color: 'var(--accent)' }} />
    ) : (
      <ArrowDown size={11} style={{ color: 'var(--accent)' }} />
    );
  };

  const stats = useMemo(() => {
    const total = rows.length;
    const onboarded = rows.filter((r) => r.onboardingCompleted).length;
    const active = rows.filter((r) => r.progressCount > 0 || r.completedLessons > 0).length;
    return { total, onboarded, active };
  }, [rows]);

  return (
    <section className="space-y-4">
      {/* Header & Refresh */}
      <div
        className="rounded-2xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Users size={16} style={{ color: 'var(--accent)' }} />
            <h2 className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              Danh sách học viên &amp; thành viên
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-mono-ref">
            <span
              className="px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--text-primary)' }}
            >
              Tổng: {stats.total}
            </span>
            <span
              className="px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage)' }}
            >
              Đã nhập hồ sơ: {stats.onboarded}
            </span>
            <span
              className="px-2.5 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
            >
              Có tiến độ: {stats.active}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <button
              type="button"
              onClick={openGroupEditor}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-80"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Tag size={12} />
              Đổi tên nhóm
            </button>
          )}
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-80 disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-panel)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <Download size={12} />
            Xuất Excel (.csv)
          </button>
          {useRemoteLearners && (
            <button
              type="button"
              disabled={loading}
              onClick={fetchLearners}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer hover:opacity-80 disabled:opacity-50"
              style={{
                backgroundColor: 'var(--bg-panel)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              Làm mới
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'A', label: groupNames.A },
              { id: 'B', label: groupNames.B },
              { id: 'C', label: groupNames.C },
              { id: 'D', label: groupNames.D },
              { id: 'none', label: 'Chưa chọn nhóm' },
            ] as const
          ).map((g) => {
            const active = groupFilter === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupFilter(g.id)}
                className="text-[12px] font-medium px-3 py-1.5 rounded-full border cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-card)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  color: active ? 'var(--accent-ink)' : 'var(--text-muted)',
                }}
              >
                {g.label}
              </button>
            );
          })}
        </div>

        <label className="relative w-full sm:w-64">
          <Search
            size={13}
            className="absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--text-subtle)' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên hoặc Gmail..."
            className="w-full pl-8 pr-3 py-1.5 rounded-full border text-[12.5px] outline-none"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
        </label>
      </div>

      {notice && (
        <p
          className="text-[12.5px] px-4 py-2.5 rounded-xl border"
          style={{
            backgroundColor: 'var(--sage-soft)',
            borderColor: 'var(--sage)',
            color: 'var(--sage)',
          }}
        >
          {notice}
        </p>
      )}

      {error && (
        <p
          className="text-[12.5px] px-4 py-2.5 rounded-xl border"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--accent)',
            color: 'var(--accent)',
          }}
        >
          {error}
        </p>
      )}

      {/* Table */}
      <div
        className="rounded-2xl border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
      >
        {loading && rows.length === 0 ? (
          <div
            className="p-10 flex items-center justify-center gap-2 text-[13px]"
            style={{ color: 'var(--text-muted)' }}
          >
            <Loader2 size={15} className="animate-spin" />
            Đang tải danh sách học viên từ DynamoDB...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-[13px]" style={{ color: 'var(--text-subtle)' }}>
            Chưa có học viên nào khớp bộ lọc.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr
                  className="border-b text-[11px] font-mono-ref uppercase tracking-wider"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-subtle)',
                  }}
                >
                  <th className="py-2.5 px-4 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort('displayName')}
                      className="inline-flex items-center gap-1 uppercase cursor-pointer hover:opacity-80"
                    >
                      Tên &amp; Email {renderSortIcon('displayName')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort('role')}
                      className="inline-flex items-center gap-1 uppercase cursor-pointer hover:opacity-80"
                    >
                      Vai trò {renderSortIcon('role')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort('youthGroup')}
                      className="inline-flex items-center gap-1 uppercase cursor-pointer hover:opacity-80"
                    >
                      Nhóm {renderSortIcon('youthGroup')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort('birthday')}
                      className="inline-flex items-center gap-1 uppercase cursor-pointer hover:opacity-80"
                    >
                      Ngày sinh {renderSortIcon('birthday')}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 font-semibold">
                    <button
                      type="button"
                      onClick={() => toggleSort('completedLessons')}
                      className="inline-flex items-center gap-1 uppercase cursor-pointer hover:opacity-80"
                    >
                      Tiến độ {renderSortIcon('completedLessons')}
                    </button>
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right">
                    <button
                      type="button"
                      onClick={() => toggleSort('lastActiveAt')}
                      className="inline-flex items-center gap-1 uppercase cursor-pointer hover:opacity-80"
                    >
                      Cập nhật {renderSortIcon('lastActiveAt')}
                    </button>
                  </th>
                  {isAdmin && <th className="py-2.5 px-4 font-semibold text-right">Hành động</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const canDelete =
                    isAdmin &&
                    r.role !== 'admin' &&
                    r.email.toLowerCase() !== currentEmail.toLowerCase();
                  return (
                  <tr
                    key={r.email}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {r.displayName}
                      </div>
                      <div className="font-mono-ref text-[11.5px]" style={{ color: 'var(--text-subtle)' }}>
                        {r.email}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className="inline-flex text-[10.5px] font-semibold px-2 py-0.5 rounded-full"
                        style={{
                          backgroundColor:
                            r.role === 'admin'
                              ? 'var(--accent-soft)'
                              : r.role === 'mod'
                                ? 'var(--sage-soft)'
                                : 'var(--bg-panel)',
                          color:
                            r.role === 'admin'
                              ? 'var(--accent)'
                              : r.role === 'mod'
                                ? 'var(--sage)'
                                : 'var(--text-muted)',
                        }}
                      >
                        {r.role === 'admin' ? 'Admin' : r.role === 'mod' ? 'Mod' : 'Học viên'}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      {r.youthGroup ? (
                        <span
                          className="font-mono-ref text-[11.5px] font-semibold px-2 py-0.5 rounded-md"
                          style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--text-primary)' }}
                        >
                          {formatYouthGroupLabel(r.youthGroup, groupNames)}
                        </span>
                      ) : (
                        <span className="text-[11.5px]" style={{ color: 'var(--text-subtle)' }}>
                          —
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono-ref text-[12px]" style={{ color: 'var(--text-muted)' }}>
                      {formatBirthday(r.birthday)}
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-mono-ref text-[12px]" style={{ color: 'var(--text-primary)' }}>
                        {r.completedLessons} bài xong
                      </span>
                      {!r.onboardingCompleted && r.role === 'learner' && (
                        <span className="block text-[10.5px]" style={{ color: 'var(--text-subtle)' }}>
                          Chưa nhập hồ sơ
                        </span>
                      )}
                    </td>
                    <td
                      className="py-3 px-4 text-right font-mono-ref text-[11.5px]"
                      style={{ color: 'var(--text-subtle)' }}
                    >
                      {formatShortDate(r.lastActiveAt)}
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(r)}
                            title="Chỉnh sửa hồ sơ"
                            aria-label={`Chỉnh sửa ${r.displayName}`}
                            className="w-9 h-9 sm:w-7 sm:h-7 rounded-full border flex items-center justify-center cursor-pointer hover:opacity-80"
                            style={{
                              backgroundColor: 'var(--bg-panel)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <Pencil size={12} />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                setError(null);
                                setNotice(null);
                                setDeleting(r);
                              }}
                              title="Xóa tài khoản"
                              aria-label={`Xóa ${r.displayName}`}
                              className="w-9 h-9 sm:w-7 sm:h-7 rounded-full border flex items-center justify-center cursor-pointer hover:opacity-80"
                              style={{
                                backgroundColor: 'var(--accent-soft)',
                                borderColor: 'var(--accent)',
                                color: 'var(--accent)',
                              }}
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Learner Modal (Admin only) */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-4"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.45)' }}
          onClick={() => !saving && setEditing(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border p-5 sm:p-6 space-y-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-popover)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Chỉnh sửa hồ sơ
                </h3>
                <p className="font-mono-ref text-[11.5px]" style={{ color: 'var(--text-subtle)' }}>
                  {editing.email}
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setEditing(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--text-muted)' }}
              >
                <X size={14} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Họ
                </span>
                <input
                  type="text"
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Tên
                </span>
                <input
                  type="text"
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>
            </div>

            <p className="text-[12px]" style={{ color: 'var(--text-subtle)' }}>
              Tên hiển thị:{' '}
              <strong style={{ color: 'var(--text-primary)' }}>
                {`${editLastName.trim()} ${editFirstName.trim()}`.trim() || editing.displayName || editing.email}
              </strong>
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Ngày sinh
                </span>
                <input
                  type="date"
                  value={editBirthday}
                  onChange={(e) => setEditBirthday(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border outline-none"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                  Nhóm
                </span>
                <select
                  value={editGroup}
                  onChange={(e) => setEditGroup(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border outline-none cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-panel)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="">Chưa chọn nhóm</option>
                  {YOUTH_GROUP_KEYS.map((g) => (
                    <option key={g} value={g}>
                      {groupNames[g]}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <p className="text-[12px]" style={{ color: 'var(--text-subtle)' }}>
              Tự động đánh dấu hoàn tất hồ sơ khi có đủ Họ, Tên và Nhóm.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setEditing(null)}
                className="tactile-pill px-4 py-2 rounded-full text-[13px] font-medium cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="tactile-btn px-5 py-2 rounded-full text-[13px] font-semibold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Youth Groups Modal (Admin only) */}
      {editingGroups && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-4"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.45)' }}
          onClick={() => !savingGroups && setEditingGroups(false)}
        >
          <form
            onSubmit={handleSaveGroupNames}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border p-5 sm:p-6 space-y-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-popover)',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Đổi tên các nhóm
                </h3>
                <p className="text-[12px]" style={{ color: 'var(--text-subtle)' }}>
                  Tên mới sẽ đồng bộ cho bảng học viên, Onboarding và Hồ sơ.
                </p>
              </div>
              <button
                type="button"
                disabled={savingGroups}
                onClick={() => setEditingGroups(false)}
                className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: 'var(--bg-panel)', color: 'var(--text-muted)' }}
              >
                <X size={14} />
              </button>
            </div>

            <div className="space-y-3">
              {YOUTH_GROUP_KEYS.map((key) => (
                <label key={key} className="flex items-center gap-3">
                  <span
                    className="w-9 h-9 rounded-xl font-mono-ref text-sm font-semibold flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent)',
                    }}
                  >
                    {key}
                  </span>
                  <input
                    type="text"
                    maxLength={40}
                    value={groupDraft[key]}
                    onChange={(e) =>
                      setGroupDraft((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    placeholder={DEFAULT_YOUTH_GROUP_NAMES[key]}
                    className="flex-1 px-3 py-2 text-sm rounded-xl border outline-none"
                    style={{
                      backgroundColor: 'var(--bg-panel)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </label>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                disabled={savingGroups}
                onClick={() => setGroupDraft({ ...DEFAULT_YOUTH_GROUP_NAMES })}
                className="text-[12.5px] font-medium cursor-pointer hover:opacity-75"
                style={{ color: 'var(--text-subtle)' }}
              >
                Khôi phục mặc định
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingGroups}
                  onClick={() => setEditingGroups(false)}
                  className="tactile-pill px-4 py-2 rounded-full text-[13px] font-medium cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={savingGroups}
                  className="tactile-btn px-5 py-2 rounded-full text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingGroups ? 'Đang lưu...' : 'Lưu tên nhóm'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Delete Account Confirmation Modal (Admin only) */}
      {deleting && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-4 py-4"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.45)' }}
          onClick={() => !deletingBusy && setDeleting(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border p-5 sm:p-6 space-y-4"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-popover)',
            }}
          >
            <h3 className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              Xác nhận xóa tài khoản
            </h3>
            <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Bạn sắp xóa vĩnh viễn tài khoản{' '}
              <strong style={{ color: 'var(--text-primary)' }}>{deleting.displayName}</strong>{' '}
              (<span className="font-mono-ref text-[12px]">{deleting.email}</span>), toàn bộ tiến độ học tập, hồ sơ cá nhân
              và tài khoản đăng nhập Cognito. Thao tác này không thể hoàn tác.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingBusy}
                onClick={() => setDeleting(null)}
                className="tactile-pill px-4 py-2 rounded-full text-[13px] font-medium cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deletingBusy}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-full text-[13px] font-semibold cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
              >
                {deletingBusy ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
