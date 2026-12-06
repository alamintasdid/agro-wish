import React, { useState, useEffect } from 'react';
import { Users, Search, ShieldCheck, Trash2, Eye, X, AlertCircle, CheckCircle2 } from 'lucide-react';

/**
 * Admin User Management panel supporting search, role updates, status toggling, and deletion.
 */
export default function AdminUserManagement() {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);

  const token = localStorage.getItem('agrowish_token');

  const fetchUsers = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (roleFilter) params.set('role', roleFilter);
      if (statusFilter) params.set('status', statusFilter);
      const res = await fetch(`/api/admin/users?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'ব্যবহারকারী তালিকা লোড করা যায়নি।');
      }
      const list = data.users || [];
      setUsers(list);
      setTotal(data.total ?? list.length ?? 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [roleFilter, statusFilter]);

  const handleViewDetail = async (userId) => {
    setError('');
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'তথ্য পাওয়া যায়নি।');
      setSelectedUser(data.user);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRoleChange = async (userId, currentRole) => {
    const nextRole = currentRole === 'ADMIN' ? 'FARMER' : 'ADMIN';
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admin/users/${userId}/role`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ role: nextRole })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'রোল পরিবর্তন ব্যর্থ।');
      setNotice(data.message);
      fetchUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleStatusChange = async (userId, currentStatus) => {
    const nextStatus = currentStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admin/users/${userId}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status: nextStatus })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'স্ট্যাটাস পরিবর্তন ব্যর্থ।');
      setNotice(data.message);
      fetchUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('আপনি কি নিশ্চিতভাবে এই ব্যবহারকারীকে মুছে ফেলতে চান?')) return;
    setError('');
    setNotice('');
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'মুছে ফেলা সম্ভব হয়নি।');
      setNotice(data.message);
      fetchUsers();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="bg-white rounded-3xl p-6 border border-slate-200/80 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-emerald-700" />
          <h3 className="text-base font-bold text-slate-900 font-bangla">
            ব্যবহারকারী ব্যবস্থাপনা ({total})
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="নাম, ইমেইল বা ফোন..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') fetchUsers(); }}
              className="pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>
          <button
            type="button"
            onClick={fetchUsers}
            className="px-3 py-2 bg-emerald-700 text-white rounded-xl font-bold cursor-pointer"
          >
            খুঁজুন
          </button>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
          >
            <option value="">সকল রোল</option>
            <option value="FARMER">FARMER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
          >
            <option value="">সকল স্ট্যাটাস</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="p-3">ID</th>
              <th className="p-3">নাম</th>
              <th className="p-3">যোগাযোগ</th>
              <th className="p-3">রোল</th>
              <th className="p-3">কার্যক্রম</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="p-4 text-center text-slate-500">লোড হচ্ছে...</td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-4 text-center text-slate-500">কোনো ব্যবহারকারী পাওয়া যায়নি।</td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.user_id} className="hover:bg-slate-50">
                  <td className="p-3 font-bold">#{u.user_id}</td>
                  <td className="p-3 font-semibold text-slate-900">{u.full_name}</td>
                  <td className="p-3 text-slate-600">
                    <div>{u.phone}</div>
                    <div className="text-[11px] text-slate-400">{u.email}</div>
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded-md font-bold ${
                        u.role === 'ADMIN'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleViewDetail(u.user_id)}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                        title="বিস্তারিত দেখুন"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRoleChange(u.user_id, u.role)}
                        className="px-2 py-1 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg font-semibold cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                        রোল বদল
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange(u.user_id, u.status || 'ACTIVE')}
                        className="px-2 py-1 bg-amber-50 text-amber-700 hover:bg-amber-100 rounded-lg font-semibold cursor-pointer"
                      >
                        {u.status === 'SUSPENDED' ? 'সক্রিয় করুন' : 'স্থগিত'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(u.user_id)}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                        title="মুছুন"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-3 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-900 font-bangla">ব্যবহারকারীর বিস্তারিত তথ্য</h4>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-full"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs space-y-1.5 text-slate-700">
              <div><strong>নাম:</strong> {selectedUser.full_name}</div>
              <div><strong>ইমেইল:</strong> {selectedUser.email}</div>
              <div><strong>ফোন:</strong> {selectedUser.phone}</div>
              <div><strong>রোল:</strong> {selectedUser.role}</div>
              <div><strong>জেলা/উপজেলা:</strong> {selectedUser.district || '-'} / {selectedUser.upazila || '-'}</div>
              <div><strong>জমি:</strong> {selectedUser.land_size ? `${selectedUser.land_size} শতক` : '-'}</div>
              <div><strong>মোট সুপারিশ:</strong> {selectedUser.total_recommendations ?? 0}</div>
              <div><strong>মোট জমি প্লট:</strong> {selectedUser.total_lands ?? 0}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
