import { useEffect, useState, type FormEvent } from 'react';
import { api, json } from '../api';
import { can, message } from '../access';
import type { CurrentUser, ManagedUser, RoleOption } from '../types';
import Modal, { ModalCloseButton } from '../components/Modal';
import SelectMenu from '../components/SelectMenu';
import ToastMessage from '../components/ToastMessage';
import ActionIconButton from '../components/ActionIconButton';

const emptyForm = { name: '', email: '', password: '', roleId: '' };

export default function UsersPage({ current, onAuthChanged }: { current: CurrentUser; onAuthChanged: () => void }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const mayView = current.permissions.users.view && (current.permissions.users.own || current.permissions.users.all);
  const mayCreate = current.permissions.users.create;

  async function load() {
    try {
      const [people, availableRoles] = await Promise.all([
        mayView ? api<ManagedUser[]>('/users') : Promise.resolve([]),
        (mayCreate || (current.permissions.users.update && current.permissions.users.all)) ? api<RoleOption[]>('/roles/assignable') : Promise.resolve([]),
      ]);
      setUsers(people); setRoles(availableRoles);
    } catch (reason) { setError(message(reason)); }
  }
  useEffect(() => { void load(); }, [current]);

  function beginEdit(user: ManagedUser) {
    setEditing(user.id);
    setForm({ name: user.name, email: user.email, password: '', roleId: user.roleId });
    setFormError(''); setNotice(''); setModalOpen(true);
  }
  function beginAdd() { setEditing(null); setForm(emptyForm); setFormError(''); setNotice(''); setModalOpen(true); }
  function reset() { setModalOpen(false); setEditing(null); setForm(emptyForm); setFormError(''); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setFormError(''); setNotice('');
    try {
      const payload = editing
        ? { name: form.name.trim(), email: form.email.trim(), ...(form.password ? { password: form.password } : {}), ...(form.roleId && canChangeRole ? { roleId: form.roleId } : {}) }
        : { name: form.name.trim(), email: form.email.trim(), password: form.password, roleId: form.roleId };
      await api(editing ? `/users/${editing}` : '/users', json(payload, editing ? 'PATCH' : 'POST'));
      setNotice(editing ? 'User updated.' : 'User added.'); reset(); await load(); onAuthChanged();
    } catch (reason) { setFormError(message(reason)); }
    finally { setBusy(false); }
  }

  async function remove(user: ManagedUser) {
    if (!window.confirm(`Delete ${user.name}?`)) return;
    setError(''); setNotice('');
    try { await api(`/users/${user.id}`, { method: 'DELETE' }); setNotice('User deleted.'); await load(); }
    catch (reason) { setError(message(reason)); }
  }

  const editedUser = users.find((user) => user.id === editing);
  const canChangeRole = !editing || (current.permissions.users.all && editing !== current.id && !editedUser?.bootstrapAdmin);

  return <div className="content-grid">
    <div className="section-heading"><div><h1>Users</h1></div><div className="heading-actions"><span className="count-pill">{users.length} users</span>{mayCreate && <button className="button primary" type="button" onClick={beginAdd}>Add user</button>}</div></div>
    <ToastMessage message={error} tone="error" onDismiss={() => setError('')} />
    <ToastMessage message={formError} tone="error" onDismiss={() => setFormError('')} />
    <ToastMessage message={notice} tone="success" onDismiss={() => setNotice('')} />
    {modalOpen && <Modal title={editing ? 'Edit user' : 'Add user'} onClose={reset} wide>
      <form className="field-grid" onSubmit={submit}>
        <label>Full name<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Full name" /></label>
        <label>Email address<input required type="email" maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@company.com" /></label>
        <label>Password<input type="password" required={!editing} minLength={8} maxLength={128} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} placeholder={editing ? 'Leave blank to keep current' : 'At least 8 characters'} /></label>
        <div className="select-field"><span className="select-field-label">Role</span><SelectMenu label="Role" disabled={!canChangeRole} value={form.roleId} placeholder="Select a role" options={[...roles.map((role) => ({ value: role.id, label: role.name })), ...(editedUser && !roles.some((role) => role.id === editedUser.roleId) ? [{ value: editedUser.roleId, label: editedUser.roleName }] : [])]} onChange={(roleId) => setForm({ ...form, roleId })} /></div>
        <div className="form-actions"><ModalCloseButton>Cancel</ModalCloseButton><button className="button primary" disabled={busy || (!editing && !form.roleId)}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add user'}</button></div>
      </form>
    </Modal>}
    {mayView && <section className="card"><div className="card-heading"><h2>Team members</h2></div><div className="table-wrap"><table><thead><tr><th className="serial-column">Sr No.</th><th>Name</th><th>Email</th><th>Role</th><th>Actions</th></tr></thead><tbody>{users.length === 0 ? <tr><td colSpan={5} className="empty">No users found.</td></tr> : users.map((user, index) => {
      const own = user.id === current.id || user.createdBy === current.id;
      const mayEdit = can(current, 'users', 'update', own) && (!user.bootstrapAdmin || user.id === current.id);
      const mayDelete = can(current, 'users', 'delete', own) && user.id !== current.id && !user.bootstrapAdmin;
      return <tr key={user.id}><td className="serial-column">{index + 1}</td><td><span className="person"><span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span><strong>{user.name}</strong></span></td><td>{user.email}</td><td><span className="badge">{user.roleName}</span></td><td><div className="row-actions">{mayEdit && <ActionIconButton icon="edit" label="Edit" onClick={() => beginEdit(user)} />}{mayDelete && <ActionIconButton icon="delete" label="Delete" onClick={() => void remove(user)} />}</div></td></tr>;
    })}</tbody></table></div></section>}
  </div>;
}
