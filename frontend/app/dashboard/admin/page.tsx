"use client";

import { useCallback, useEffect, useState } from "react";
import { apiUrl } from "@/lib/api";
import { ensureBrowserAccessToken } from "@/lib/auth/browser-token";
import { HeaderActions } from "@/components/dashboard/HeaderActions";

type Role = "admin" | "teacher" | "student";
type SearchBy = "all" | "name" | "email";

interface AdminUser {
  id: string;
  email?: string | null;
  full_name?: string | null;
  role: Role;
  created_at?: string;
}

interface Counts {
  admin: number;
  teacher: number;
  student: number;
}

const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  teacher: "Giảng viên",
  student: "Sinh viên",
};

const EMPTY_FORM = {
  full_name: "",
  email: "",
  password: "",
  role: "teacher" as Role,
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [counts, setCounts] = useState<Counts>({ admin: 0, teacher: 0, student: 0 });
  const [totalFiltered, setTotalFiltered] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [filterRole, setFilterRole] = useState<"" | Role>("");
  const [searchBy, setSearchBy] = useState<SearchBy>("all");
  const [searchDraft, setSearchDraft] = useState("");
  const [searchApplied, setSearchApplied] = useState("");

  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [editUser, setEditUser] = useState<AdminUser | null>(null);
  const [editForm, setEditForm] = useState({ full_name: "", email: "", role: "student" as Role });
  const [deleteUser, setDeleteUser] = useState<AdminUser | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await ensureBrowserAccessToken();
      if (!token) {
        setError("Phiên đăng nhập hết hạn.");
        return;
      }
      const params = new URLSearchParams();
      if (filterRole) params.set("role", filterRole);
      if (searchApplied.trim()) {
        params.set("q", searchApplied.trim());
        params.set("search_by", searchBy);
      }
      const res = await fetch(apiUrl(`/api/admin/users?${params}`), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || data.detail || "Không tải được danh sách người dùng.");
        return;
      }
      setUsers(data.data?.users || []);
      setCounts(data.data?.counts || { admin: 0, teacher: 0, student: 0 });
      setTotalFiltered(Number(data.data?.total_filtered ?? data.data?.users?.length ?? 0));
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, [filterRole, searchApplied, searchBy]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  function applySearch(e?: React.FormEvent) {
    e?.preventDefault();
    setSearchApplied(searchDraft.trim());
  }

  function clearFilters() {
    setSearchDraft("");
    setSearchApplied("");
    setSearchBy("all");
    setFilterRole("");
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const token = await ensureBrowserAccessToken();
      if (!token) {
        setError("Phiên đăng nhập hết hạn.");
        return;
      }
      const res = await fetch(apiUrl("/api/admin/users"), {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: createForm.full_name.trim(),
          email: createForm.email.trim(),
          password: createForm.password,
          role: createForm.role,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || data.detail || "Không tạo được tài khoản.");
        return;
      }
      setMessage(`Đã tạo tài khoản ${ROLE_LABEL[createForm.role]}: ${createForm.email.trim()}`);
      setCreateForm(EMPTY_FORM);
      await loadUsers();
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  }

  function openEdit(user: AdminUser) {
    setEditUser(user);
    setEditForm({
      full_name: user.full_name || "",
      email: user.email || "",
      role: user.role,
    });
    setError(null);
    setMessage(null);
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editUser) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const token = await ensureBrowserAccessToken();
      if (!token) {
        setError("Phiên đăng nhập hết hạn.");
        return;
      }
      const res = await fetch(apiUrl(`/api/admin/users/${editUser.id}`), {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          full_name: editForm.full_name.trim(),
          email: editForm.email.trim(),
          role: editForm.role,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || data.detail || "Không cập nhật được người dùng.");
        return;
      }
      setMessage("Đã cập nhật thông tin người dùng.");
      setEditUser(null);
      await loadUsers();
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteUser) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const token = await ensureBrowserAccessToken();
      if (!token) {
        setError("Phiên đăng nhập hết hạn.");
        return;
      }
      const res = await fetch(apiUrl(`/api/admin/users/${deleteUser.id}`), {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.message || data.detail || "Không xóa được người dùng.");
        return;
      }
      setMessage(data.message || "Đã xóa tài khoản.");
      setDeleteUser(null);
      await loadUsers();
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="db-main">
      <div className="db-topbar">
        <div>
          <p className="db-topbar-title">Quản trị người dùng</p>
          <p className="db-topbar-subtitle">
            Tìm kiếm, lọc, thêm / sửa / xóa tài khoản và phân quyền
          </p>
        </div>
        <HeaderActions />
      </div>

      <div className="db-content admin-page">
        <div className="admin-stats">
          {(
            [
              ["", "Tất cả", counts.admin + counts.teacher + counts.student],
              ["admin", ROLE_LABEL.admin, counts.admin],
              ["teacher", ROLE_LABEL.teacher, counts.teacher],
              ["student", ROLE_LABEL.student, counts.student],
            ] as const
          ).map(([role, label, count]) => (
            <button
              key={label}
              type="button"
              className={`admin-stat ${filterRole === role ? "is-active" : ""}`}
              onClick={() => setFilterRole(role)}
            >
              <span className="admin-stat-label">{label}</span>
              <span className="admin-stat-value">{count}</span>
            </button>
          ))}
        </div>

        {(error || message) && (
          <div className={error ? "auth-alert-error" : "upload-success"} style={{ margin: 0 }}>
            {error || message}
          </div>
        )}

        <section className="lec-side-card admin-card">
          <div className="admin-card-head">
            <p className="lec-side-card-title">Thêm tài khoản mới</p>
          </div>
          <form onSubmit={handleCreate} className="admin-form-grid">
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" htmlFor="admin-name">Họ tên</label>
              <input
                id="admin-name"
                className="form-input"
                value={createForm.full_name}
                onChange={(e) => setCreateForm((f) => ({ ...f, full_name: e.target.value }))}
                required
                minLength={2}
                placeholder="Nguyễn Văn A"
                disabled={saving}
              />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" htmlFor="admin-email">Email</label>
              <input
                id="admin-email"
                type="email"
                className="form-input"
                value={createForm.email}
                onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))}
                required
                placeholder="gv@ictu.edu.vn"
                disabled={saving}
              />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" htmlFor="admin-password">Mật khẩu</label>
              <input
                id="admin-password"
                type="password"
                className="form-input"
                value={createForm.password}
                onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))}
                required
                minLength={8}
                placeholder="Tối thiểu 8 ký tự"
                disabled={saving}
              />
            </div>
            <div className="form-group" style={{ margin: 0 }}>
              <label className="form-label" htmlFor="admin-role">Vai trò</label>
              <select
                id="admin-role"
                className="form-input"
                value={createForm.role}
                onChange={(e) => setCreateForm((f) => ({ ...f, role: e.target.value as Role }))}
                disabled={saving}
              >
                <option value="teacher">Giảng viên</option>
                <option value="student">Sinh viên</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <button type="submit" className="l-btn-primary admin-submit" disabled={saving}>
              {saving ? "Đang tạo…" : "+ Thêm tài khoản"}
            </button>
          </form>
        </section>

        <section className="lec-side-card admin-card">
          <div className="admin-card-head">
            <div>
              <p className="lec-side-card-title" style={{ marginBottom: 4 }}>Danh sách người dùng</p>
              <p className="admin-muted">
                Hiển thị {totalFiltered} kết quả
                {searchApplied ? ` · từ khóa “${searchApplied}”` : ""}
                {filterRole ? ` · ${ROLE_LABEL[filterRole]}` : ""}
              </p>
            </div>
          </div>

          <form className="admin-filter-bar" onSubmit={applySearch}>
            <div className="form-group" style={{ margin: 0, flex: "1 1 220px" }}>
              <label className="form-label" htmlFor="admin-search">Từ khóa</label>
              <input
                id="admin-search"
                className="form-input"
                placeholder="Nhập họ tên hoặc email…"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
              />
            </div>
            <div className="form-group" style={{ margin: 0, flex: "0 1 160px" }}>
              <label className="form-label" htmlFor="admin-search-by">Tìm theo</label>
              <select
                id="admin-search-by"
                className="form-input"
                value={searchBy}
                onChange={(e) => setSearchBy(e.target.value as SearchBy)}
              >
                <option value="all">Họ tên hoặc email</option>
                <option value="name">Chỉ họ tên</option>
                <option value="email">Chỉ email</option>
              </select>
            </div>
            <div className="form-group" style={{ margin: 0, flex: "0 1 160px" }}>
              <label className="form-label" htmlFor="admin-filter-role">Vai trò</label>
              <select
                id="admin-filter-role"
                className="form-input"
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value as "" | Role)}
              >
                <option value="">Tất cả vai trò</option>
                <option value="admin">Admin</option>
                <option value="teacher">Giảng viên</option>
                <option value="student">Sinh viên</option>
              </select>
            </div>
            <div className="admin-filter-actions">
              <button type="submit" className="l-btn-primary">Tìm kiếm</button>
              <button type="button" className="l-btn-secondary" onClick={clearFilters}>Xóa lọc</button>
              <button type="button" className="l-btn-secondary" onClick={() => void loadUsers()}>Làm mới</button>
            </div>
          </form>

          {loading ? (
            <div style={{ display: "flex", justifyContent: "center", padding: 40 }}>
              <div className="upload-spinner" />
            </div>
          ) : users.length === 0 ? (
            <p className="admin-muted" style={{ padding: "24px 0" }}>
              Không có người dùng khớp bộ lọc. Thử đổi từ khóa hoặc xóa lọc.
            </p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Họ tên</th>
                    <th>Email</th>
                    <th>Vai trò</th>
                    <th>Ngày tạo</th>
                    <th style={{ textAlign: "right" }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td className="admin-name">{user.full_name || "—"}</td>
                      <td>{user.email || "—"}</td>
                      <td>
                        <span className={`admin-role-pill role-${user.role}`}>
                          {ROLE_LABEL[user.role]}
                        </span>
                      </td>
                      <td className="admin-muted">
                        {user.created_at
                          ? new Date(user.created_at).toLocaleString("vi-VN")
                          : "—"}
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          <button
                            type="button"
                            className="admin-action-btn"
                            onClick={() => openEdit(user)}
                            disabled={saving}
                          >
                            Sửa
                          </button>
                          <button
                            type="button"
                            className="admin-action-btn danger"
                            onClick={() => setDeleteUser(user)}
                            disabled={saving}
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {editUser && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <form className="admin-modal" onSubmit={handleEdit}>
            <h3>Sửa người dùng</h3>
            <p className="admin-muted">Cập nhật họ tên, email hiển thị và vai trò.</p>
            <div className="form-group">
              <label className="form-label" htmlFor="edit-name">Họ tên</label>
              <input
                id="edit-name"
                className="form-input"
                value={editForm.full_name}
                onChange={(e) => setEditForm((f) => ({ ...f, full_name: e.target.value }))}
                required
                minLength={2}
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="edit-email">Email</label>
              <input
                id="edit-email"
                type="email"
                className="form-input"
                value={editForm.email}
                onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                required
                disabled={saving}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="edit-role">Vai trò</label>
              <select
                id="edit-role"
                className="form-input"
                value={editForm.role}
                onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value as Role }))}
                disabled={saving}
              >
                <option value="teacher">Giảng viên</option>
                <option value="student">Sinh viên</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="admin-modal-actions">
              <button type="button" className="l-btn-secondary" onClick={() => setEditUser(null)} disabled={saving}>
                Hủy
              </button>
              <button type="submit" className="l-btn-primary" disabled={saving}>
                {saving ? "Đang lưu…" : "Lưu thay đổi"}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteUser && (
        <div className="admin-modal-backdrop" role="dialog" aria-modal="true">
          <div className="admin-modal">
            <h3>Xóa tài khoản?</h3>
            <p className="admin-muted">
              Bạn sắp xóa <strong>{deleteUser.full_name || deleteUser.email}</strong>
              {deleteUser.email ? ` (${deleteUser.email})` : ""}. Hành động này không hoàn tác.
            </p>
            <div className="admin-modal-actions">
              <button type="button" className="l-btn-secondary" onClick={() => setDeleteUser(null)} disabled={saving}>
                Hủy
              </button>
              <button type="button" className="l-btn-primary admin-btn-danger" onClick={() => void handleDelete()} disabled={saving}>
                {saving ? "Đang xóa…" : "Xác nhận xóa"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
