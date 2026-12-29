import { useEffect, useState, type FormEvent } from 'react';
import { can, message } from '../access';
import { api, json } from '../api';
import ActionIconButton from '../components/ActionIconButton';
import Modal, { ModalCloseButton } from '../components/Modal';
import ToastMessage from '../components/ToastMessage';
import type { CurrentUser, Customer } from '../types';

type CustomerForm = Pick<Customer, 'name' | 'phone' | 'email' | 'address'>;
const emptyForm: CustomerForm = { name: '', phone: '', email: '', address: '' };

export default function CustomersPage({ current }: { current: CurrentUser }) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Customer | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<CustomerForm>(emptyForm);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const rule = current.permissions.customers;
  const mayView = Boolean(rule?.view && (rule.own || rule.all));
  const mayCreate = Boolean(rule?.create);

  async function load() {
    if (!mayView) return;
    setLoading(true);
    try { setCustomers(await api<Customer[]>('/customers')); setError(''); }
    catch (reason) { setError(message(reason)); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, [current]);

  function openAdd() { setEditing(null); setForm(emptyForm); setFormError(''); setModalOpen(true); }
  function openEdit(customer: Customer) {
    setEditing(customer);
    setForm({ name: customer.name, phone: customer.phone, email: customer.email, address: customer.address });
    setFormError(''); setModalOpen(true);
  }
  function closeModal() { setModalOpen(false); setEditing(null); setFormError(''); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setFormError(''); setNotice('');
    try {
      const payload = { name: form.name.trim(), phone: form.phone.trim(), email: form.email.trim(), address: form.address.trim() };
      await api(editing ? `/customers/${editing.id}` : '/customers', json(payload, editing ? 'PATCH' : 'POST'));
      closeModal(); setNotice(editing ? 'Customer updated.' : 'Customer added.'); await load();
    } catch (reason) { setFormError(message(reason)); }
    finally { setBusy(false); }
  }

  async function remove(customer: Customer) {
    if (!window.confirm(`Delete ${customer.name}?`)) return;
    setError(''); setNotice('');
    try { await api(`/customers/${customer.id}`, { method: 'DELETE' }); setNotice('Customer deleted.'); await load(); }
    catch (reason) { setError(message(reason)); }
  }

  const filtered = customers.filter((customer) => `${customer.name} ${customer.phone} ${customer.email}`.toLowerCase().includes(search.trim().toLowerCase()));

  return <div className="content-grid customers-page">
    <div className="section-heading"><h1>Customers</h1><div className="heading-actions">{mayView && <span className="count-pill">{customers.length} customers</span>}{mayCreate && <button type="button" className="button primary" onClick={openAdd}>Add customer</button>}</div></div>
    <ToastMessage message={error} tone="error" onDismiss={() => setError('')} />
    <ToastMessage message={formError} tone="error" onDismiss={() => setFormError('')} />
    <ToastMessage message={notice} tone="success" onDismiss={() => setNotice('')} />
    {mayView && <section className="card inventory-card"><div className="card-heading"><h2>Customer list</h2><label className="inventory-search"><span className="sr-only">Search customers</span><input type="search" placeholder="Search customers" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div><div className="table-wrap"><table><thead><tr><th className="serial-column">Sr No.</th><th>Customer</th><th>Phone</th><th>Email</th><th>Address</th><th>Actions</th></tr></thead><tbody>{loading ? <tr><td colSpan={6} className="empty">Loading customers…</td></tr> : filtered.length === 0 ? <tr><td colSpan={6} className="empty">{search ? 'No matching customers.' : 'No customers yet.'}</td></tr> : filtered.map((customer, index) => {
      const own = customer.createdBy === current.id;
      return <tr key={customer.id}><td className="serial-column">{index + 1}</td><td><strong>{customer.name}</strong></td><td>{customer.phone || '—'}</td><td>{customer.email || '—'}</td><td>{customer.address || '—'}</td><td><div className="row-actions">{can(current, 'customers', 'update', own) && <ActionIconButton icon="edit" label="Edit" onClick={() => openEdit(customer)} />}{can(current, 'customers', 'delete', own) && <ActionIconButton icon="delete" label="Delete" onClick={() => void remove(customer)} />}</div></td></tr>;
    })}</tbody></table></div></section>}
    {modalOpen && <Modal title={editing ? 'Edit customer' : 'Add customer'} onClose={closeModal} wide><form className="field-grid" onSubmit={(event) => void submit(event)}><label>Customer name<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label>Phone<input type="tel" maxLength={30} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label><label>Email<input type="email" maxLength={254} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label><label>Address<input maxLength={300} value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label><div className="form-actions"><ModalCloseButton>Cancel</ModalCloseButton><button className="button primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add customer'}</button></div></form></Modal>}
  </div>;
}
