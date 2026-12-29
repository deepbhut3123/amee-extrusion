import { useEffect, useState, type FormEvent } from 'react';
import Modal, { ModalCloseButton } from '../components/Modal';
import { can, message } from '../access';
import { api, json } from '../api';
import ToastMessage from '../components/ToastMessage';
import ActionIconButton from '../components/ActionIconButton';
import type { AccessCatalog, CurrentUser, PermissionKey, Permissions, Role } from '../types';

function PermissionMatrix({ catalog, permissions, onToggle, current, className = '' }: {
  catalog: AccessCatalog;
  permissions: Permissions;
  onToggle?: (resource: string, action: PermissionKey) => void;
  current?: CurrentUser;
  className?: string;
}) {
  return <div className={`table-wrap ${className}`}><table className="permission-table"><thead><tr><th className="serial-column">Sr No.</th><th>Menu</th>{catalog.actions.map((action) => <th key={action.key}>{action.label}</th>)}</tr></thead><tbody>
    {catalog.menus.map((menu, index) => <tr key={menu.key}><td className="serial-column">{index + 1}</td><td><strong>{menu.label}</strong></td>{catalog.actions.map((action) => {
      const checked = Boolean(permissions[menu.key]?.[action.key]);
      const cannotGrant = current && !current.bootstrapAdmin && !current.permissions[menu.key]?.[action.key] && !checked;
      return <td key={action.key}>{onToggle
        ? <input type="checkbox" aria-label={`${menu.label} ${action.label}`} checked={checked} disabled={Boolean(cannotGrant)} onChange={() => onToggle(menu.key, action.key)} />
        : <span className={checked ? 'permission-yes' : 'permission-no'}>{checked ? 'Yes' : '—'}</span>}</td>;
    })}</tr>)}
  </tbody></table></div>;
}

export default function RolesPage({ current, catalog, onAuthChanged }: { current: CurrentUser; catalog: AccessCatalog; onAuthChanged: () => void }) {
  const [roles, setRoles] = useState<Role[]>([]);
  const [roleForm, setRoleForm] = useState<{ id: string | null; name: string } | null>(null);
  const [permissionRole, setPermissionRole] = useState<Role | null>(null);
  const [draft, setDraft] = useState<Permissions | null>(null);
  const [error, setError] = useState('');
  const [modalError, setModalError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const rule = current.permissions.roles;
  const mayView = Boolean(rule?.view && (rule.own || rule.all));
  const mayCreate = Boolean(rule?.create);

  async function load() {
    if (!mayView) return;
    try { setRoles(await api<Role[]>('/roles')); }
    catch (reason) { setError(message(reason)); }
  }
  useEffect(() => { void load(); }, [current]);

  async function openPermissions(role: Role) {
    setModalError(''); setError('');
    try {
      const latest = await api<Role>(`/roles/${role.id}/permissions`);
      setPermissionRole(latest); setDraft(structuredClone(latest.permissions));
    } catch (reason) { setError(message(reason)); }
  }
  function toggle(resource: string, action: PermissionKey) {
    if (!draft) return;
    const currentRule = draft[resource] ?? { view: false, own: false, all: false, create: false, update: false, delete: false };
    setDraft({ ...draft, [resource]: { ...currentRule, [action]: !currentRule[action] } });
  }
  async function savePermissions() {
    if (!permissionRole || !draft) return;
    setBusy(true); setModalError(''); setNotice('');
    try {
      const updated = await api<Role>(`/roles/${permissionRole.id}/permissions`, json(draft, 'PUT'));
      setRoles((items) => items.map((role) => role.id === updated.id ? updated : role));
      setPermissionRole(null); setDraft(null);
      setNotice(`Permissions saved for ${updated.name}.`); onAuthChanged();
    } catch (reason) { setModalError(message(reason)); }
    finally { setBusy(false); }
  }

  async function submitRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!roleForm) return;
    setBusy(true); setModalError(''); setNotice('');
    try {
      await api<Role>(roleForm.id ? `/roles/${roleForm.id}` : '/roles', json({ name: roleForm.name.trim() }, roleForm.id ? 'PATCH' : 'POST'));
      setRoleForm(null); setNotice(roleForm.id ? 'Role updated.' : 'Role added. Use Manage permissions to set its access.');
      await load();
    } catch (reason) { setModalError(message(reason)); }
    finally { setBusy(false); }
  }
  async function remove(role: Role) {
    if (!window.confirm(`Delete role ${role.name}?`)) return;
    setError(''); setNotice('');
    try {
      await api(`/roles/${role.id}`, { method: 'DELETE' });
      setNotice('Role deleted.'); await load();
    } catch (reason) { setError(message(reason)); }
  }

  const canEditPermissions = permissionRole && can(current, 'roles', 'update', permissionRole.createdBy === current.id);

  return <div className="content-grid">
    <div className="section-heading"><div><h1>Roles & permissions</h1></div><div className="heading-actions"><span className="count-pill">{roles.length} roles</span>{mayCreate && <button type="button" className="button primary" onClick={() => { setRoleForm({ id: null, name: '' }); setModalError(''); }}>Add role</button>}</div></div>
    <ToastMessage message={error} tone="error" onDismiss={() => setError('')} />
    <ToastMessage message={modalError} tone="error" onDismiss={() => setModalError('')} />
    <ToastMessage message={notice} tone="success" onDismiss={() => setNotice('')} />
    {mayView && <section className="card"><div className="card-heading"><h2>Role list</h2></div><div className="table-wrap"><table><thead><tr><th className="serial-column">Sr No.</th><th>Role</th><th>Type</th><th>Actions</th></tr></thead><tbody>
      {roles.length === 0 ? <tr><td colSpan={4} className="empty">No roles found.</td></tr> : roles.map((role, index) => {
        const own = role.createdBy === current.id;
        return <tr key={role.id}><td className="serial-column">{index + 1}</td><td><strong>{role.name}</strong></td><td><span className="badge">{role.system ? 'System' : 'Custom'}</span></td><td><div className="row-actions"><button type="button" onClick={() => void openPermissions(role)}>Manage permissions</button>{!role.system && can(current, 'roles', 'update', own) && <ActionIconButton icon="edit" label="Edit" onClick={() => { setRoleForm({ id: role.id, name: role.name }); setModalError(''); }} />}{!role.system && can(current, 'roles', 'delete', own) && <ActionIconButton icon="delete" label="Delete" onClick={() => void remove(role)} />}</div></td></tr>;
      })}
    </tbody></table></div></section>}

    {roleForm && <Modal title={roleForm.id ? 'Edit role' : 'Add role'} onClose={() => setRoleForm(null)}><form className="modal-form" onSubmit={submitRole}><label>Role name<input required maxLength={80} value={roleForm.name} onChange={(event) => setRoleForm({ ...roleForm, name: event.target.value })} placeholder="For example, Sales Manager" /></label><div className="form-actions"><ModalCloseButton>Cancel</ModalCloseButton><button className="button primary" disabled={busy}>{busy ? 'Saving…' : roleForm.id ? 'Save changes' : 'Add role'}</button></div></form></Modal>}

    {permissionRole && draft && <Modal title={`Manage ${permissionRole.name} permissions`} onClose={() => { setPermissionRole(null); setDraft(null); }} wide className="permissions-modal"><p className="hint">Changes are saved to this role in the backend. Own covers records created by a user and their own account. All covers every record.</p><PermissionMatrix className="permission-dialog-table" catalog={catalog} permissions={draft} current={current} onToggle={canEditPermissions ? toggle : undefined} />{permissionRole.system && permissionRole.name === 'Administrator' && <p className="hint modal-note">Administrator must retain user visibility and role management access.</p>}<div className="form-actions"><ModalCloseButton>Close</ModalCloseButton>{canEditPermissions && <button type="button" className="button primary" disabled={busy} onClick={() => void savePermissions()}>{busy ? 'Saving…' : 'Save permissions'}</button>}</div></Modal>}
  </div>;
}
