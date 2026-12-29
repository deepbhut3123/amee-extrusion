import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { can, message } from '../access';
import { api, json } from '../api';
import Icon from '../components/Icon';
import Modal, { ModalCloseButton } from '../components/Modal';
import SelectMenu from '../components/SelectMenu';
import ToastMessage from '../components/ToastMessage';
import ActionIconButton from '../components/ActionIconButton';
import type { CurrentUser, Product, InventoryKind } from '../types';

type ProductForm = Pick<Product, 'kind' | 'name' | 'sku' | 'unit' | 'reference' | 'notes'>;
const kinds: InventoryKind[] = ['jobWork', 'inHouse'];
const productPath = (kind: InventoryKind) => `/products/${kind === 'jobWork' ? 'job-work' : 'in-house'}`;
const pagePath = (kind: InventoryKind) => `/${kind === 'jobWork' ? 'job-work' : 'in-house'}/inventory`;
const kindLabel = (kind: InventoryKind) => kind === 'jobWork' ? 'Job Work' : 'In House';
const emptyForm = (kind: InventoryKind): ProductForm => ({ kind, name: '', sku: '', unit: 'pcs', reference: '', notes: '' });

export default function ProductMasterPage({ current }: { current: CurrentUser }) {
  const viewable = kinds.filter((kind) => {
    const rule = current.permissions[kind];
    return Boolean(rule?.view && (rule.own || rule.all));
  });
  const creatable = kinds.filter((kind) => can(current, kind, 'create'));
  const [items, setItems] = useState<Product[]>([]);
  const [filter, setFilter] = useState<'all' | InventoryKind>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ProductForm>(emptyForm(creatable[0] ?? 'jobWork'));
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);

  async function load() {
    if (!viewable.length) { setItems([]); return; }
    setLoading(true);
    const results = await Promise.allSettled(viewable.map((kind) => api<Product[]>(productPath(kind))));
    setItems(results.flatMap((result) => result.status === 'fulfilled' ? result.value : []));
    const failed = results.find((result) => result.status === 'rejected');
    setError(failed?.status === 'rejected' ? message(failed.reason) : '');
    setLoading(false);
  }

  useEffect(() => { void load(); }, [current]);

  function openAdd() {
    setEditing(null);
    setForm(emptyForm(creatable[0] ?? 'jobWork'));
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(item: Product) {
    setEditing(item);
    setForm({ kind: item.kind, name: item.name, sku: item.sku, unit: item.unit, reference: item.reference, notes: item.notes });
    setFormError('');
    setModalOpen(true);
  }

  function closeModal() { setModalOpen(false); setEditing(null); setFormError(''); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setFormError(''); setNotice('');
    try {
      const { kind, ...fields } = form;
      const payload = { ...fields, name: fields.name.trim(), sku: fields.sku.trim(), unit: fields.unit.trim(), reference: fields.reference.trim(), notes: fields.notes.trim() };
      if (editing) await api(`${productPath(editing.kind)}/${editing.id}`, json({ ...payload, kind }, 'PATCH'));
      else await api(productPath(kind), json(payload, 'POST'));
      closeModal();
      setNotice(editing ? 'Product updated.' : `Product added to ${kindLabel(kind)} products.`);
      await load();
    } catch (reason) { setFormError(message(reason)); }
    finally { setBusy(false); }
  }

  async function remove(item: Product) {
    if (!window.confirm(`Delete ${item.name} from Product Master?`)) return;
    setError(''); setNotice('');
    try {
      await api(`${productPath(item.kind)}/${item.id}`, { method: 'DELETE' });
      setNotice('Product deleted.');
      await load();
    } catch (reason) { setError(message(reason)); }
  }

  const filtered = items.filter((item) =>
    (filter === 'all' || item.kind === filter) &&
    `${item.name} ${item.sku} ${item.reference}`.toLowerCase().includes(search.trim().toLowerCase()),
  ).sort((a, b) => a.name.localeCompare(b.name));
  const selectableKinds = editing ? kinds.filter((kind) => kind === editing.kind || creatable.includes(kind)) : creatable;

  return <div className="content-grid product-master-page">
    <div className="section-heading">
      <div><h1>Product Master</h1></div>
      <div className="heading-actions">{viewable.length > 0 && <span className="count-pill">{items.length} products</span>}{creatable.length > 0 && <button type="button" className="button primary product-add-button" onClick={openAdd}><span aria-hidden="true">+</span> Add product</button>}</div>
    </div>
    <ToastMessage message={error} tone="error" onDismiss={() => setError('')} />
    <ToastMessage message={formError} tone="error" onDismiss={() => setFormError('')} />
    <ToastMessage message={notice} tone="success" onDismiss={() => setNotice('')} />
    {viewable.length > 0 && <section className="card product-master-card">
      <div className="product-master-card-header">
        <div><h2>All products</h2></div>
        <div className="product-master-filters">
          <SelectMenu className="product-filter-select" label="Filter by type" value={filter} options={[{ value: 'all', label: 'All types' }, ...viewable.map((kind) => ({ value: kind, label: kindLabel(kind) }))]} onChange={(value) => setFilter(value as 'all' | InventoryKind)} />
          <label className="product-search"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m16 16 4.2 4.2"/></svg><span className="sr-only">Search products</span><input type="search" placeholder="Search name, code or customer" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        </div>
      </div>
      <div className="table-wrap product-table-wrap"><table className="product-table"><thead><tr><th className="serial-column">Sr No.</th><th>Product</th><th>Item code</th><th>Type</th><th>Unit</th><th>Customer / location</th><th>Actions</th></tr></thead><tbody>{loading ? <tr><td colSpan={7} className="empty">Loading products…</td></tr> : filtered.length === 0 ? <tr><td colSpan={7} className="empty">{search || filter !== 'all' ? 'No matching products found.' : 'No products yet. Add the first product to get started.'}</td></tr> : filtered.map((item, index) => {
        const own = item.createdBy === current.id;
        return <tr key={item.id}><td className="serial-column">{index + 1}</td>
          <td><div className="product-identity"><span className={`product-symbol product-symbol-${item.kind}`} aria-hidden="true"><Icon name="products" size={18} /></span><span><strong>{item.name}</strong>{item.notes && <small>{item.notes}</small>}</span></div></td>
          <td><span className="product-code">{item.sku}</span></td>
          <td><Link className={`product-type-link product-type-${item.kind}`} to={pagePath(item.kind)}><span className="product-type-dot" />{kindLabel(item.kind)}</Link></td>
          <td>{item.unit}</td><td>{item.reference || '—'}</td>
          <td><div className="row-actions product-row-actions">{can(current, item.kind, 'update', own) && <ActionIconButton icon="edit" label="Edit" onClick={() => openEdit(item)} />}{can(current, item.kind, 'delete', own) && <ActionIconButton icon="delete" label="Delete" onClick={() => void remove(item)} />}</div></td>
        </tr>;
      })}</tbody></table></div>
      <div className="product-table-footer">Showing <strong>{filtered.length}</strong> of <strong>{items.length}</strong> products</div>
    </section>}
    {modalOpen && <Modal title={editing ? 'Edit product' : 'Add product'} onClose={closeModal} wide className="product-modal">
      <form className="product-form" onSubmit={(event) => void submit(event)}>
        <div className="product-form-body">
          <div className="product-form-grid">
            <div className="product-type-field select-field"><span className="select-field-label">Product type</span><SelectMenu label="Product type" value={form.kind} options={selectableKinds.map((kind) => ({ value: kind, label: kindLabel(kind) }))} onChange={(value) => setForm({ ...form, kind: value as InventoryKind })} /></div>
            <label>Product name<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Aluminium billet" /></label>
            <label>Item code<input required maxLength={80} value={form.sku} onChange={(event) => setForm({ ...form, sku: event.target.value })} placeholder="e.g. AL-001" /></label>
            <label>Unit<input required maxLength={30} value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} placeholder="pcs, kg, m…" /></label>
            <label>{form.kind === 'jobWork' ? 'Customer / party' : 'Location'}<input maxLength={120} value={form.reference} onChange={(event) => setForm({ ...form, reference: event.target.value })} placeholder={form.kind === 'jobWork' ? 'Customer name' : 'Storage location'} /></label>
            <label>Notes<input maxLength={500} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Optional details" /></label>
          </div>
        </div>
        <div className="product-form-actions"><ModalCloseButton>Cancel</ModalCloseButton><button className="button primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add product'}</button></div>
      </form>
    </Modal>}
  </div>;
}
