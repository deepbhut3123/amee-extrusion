import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { can, message } from '../access';
import { api, json } from '../api';
import Modal, { ModalCloseButton } from '../components/Modal';
import SelectMenu from '../components/SelectMenu';
import ToastMessage from '../components/ToastMessage';
import ActionIconButton from '../components/ActionIconButton';
import type { CurrentUser, InventoryItem, InventoryKind, ProductOption, WorkOrder } from '../types';

export default function InventoryPage({ current, kind }: { current: CurrentUser; kind: InventoryKind }) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [pendingOrders, setPendingOrders] = useState<WorkOrder[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('0');
  const [error, setError] = useState('');
  const [pendingError, setPendingError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const isJobWork = kind === 'jobWork';
  const title = isJobWork ? 'Job work inventory' : 'In-house inventory';
  const path = isJobWork ? '/inventory/job-work' : '/inventory/in-house';
  const rule = current.permissions[kind];
  const mayView = Boolean(rule?.view && (rule.own || rule.all));
  const mayCreate = Boolean(rule?.create);
  const orderRule = current.permissions.workOrders;
  const mayViewOrders = !isJobWork && Boolean(orderRule?.view && (orderRule.own || orderRule.all));

  async function load() {
    if (!mayView) return;
    setLoading(true);
    try { setItems(await api<InventoryItem[]>(path)); setError(''); }
    catch (reason) { setError(message(reason)); }
    finally { setLoading(false); }
  }
  async function loadPending() {
    if (!mayView || !mayViewOrders) return;
    try { setPendingOrders(await api<WorkOrder[]>('/work-orders/pending/in-house')); setPendingError(''); }
    catch (reason) { setPendingError(message(reason)); }
  }
  useEffect(() => { setItems([]); setPendingOrders([]); setSearch(''); void load(); void loadPending(); }, [kind, current]);

  async function openAdd() {
    setEditing(null); setProductId(''); setQuantity('0'); setFormError(''); setProducts([]); setModalOpen(true); setLoadingProducts(true);
    try { setProducts(await api<ProductOption[]>(`/products/${isJobWork ? 'job-work' : 'in-house'}/options`)); }
    catch (reason) { setFormError(message(reason)); }
    finally { setLoadingProducts(false); }
  }
  function openEdit(item: InventoryItem) {
    setEditing(item); setProductId(item.productId); setQuantity(String(item.quantity)); setFormError(''); setModalOpen(true);
  }
  function closeModal() { setModalOpen(false); setEditing(null); setProductId(''); setQuantity('0'); setFormError(''); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing && !productId) { setFormError('Select a product.'); return; }
    setBusy(true); setFormError(''); setNotice('');
    try {
      const payload = editing ? { quantity: Number(quantity) } : { productId, quantity: Number(quantity) };
      await api(editing ? `${path}/${editing.id}` : path, json(payload, editing ? 'PATCH' : 'POST'));
      closeModal(); setNotice(editing ? 'Quantity updated.' : 'Product added to inventory.'); await load();
    } catch (reason) { setFormError(message(reason)); }
    finally { setBusy(false); }
  }

  async function remove(item: InventoryItem) {
    if (!window.confirm(`Remove ${item.name} from ${title}?`)) return;
    setError(''); setNotice('');
    try { await api(`${path}/${item.id}`, { method: 'DELETE' }); setNotice('Inventory entry removed.'); await load(); }
    catch (reason) { setError(message(reason)); }
  }

  const filtered = items.filter((item) => `${item.name} ${item.sku}`.toLowerCase().includes(search.toLowerCase().trim()));
  const availableProducts = products.filter((product) => !items.some((item) => item.productId === product.id));

  return <div className="content-grid inventory-page">
    <div className="section-heading"><div><h1>{title}</h1></div><div className="heading-actions">{mayView && <span className="count-pill">{items.length} items</span>}{mayCreate && <button type="button" className="button primary" onClick={() => void openAdd()}>Add inventory</button>}</div></div>
    <ToastMessage message={error} tone="error" onDismiss={() => setError('')} />
    <ToastMessage message={pendingError} tone="error" onDismiss={() => setPendingError('')} />
    <ToastMessage message={formError} tone="error" onDismiss={() => setFormError('')} />
    <ToastMessage message={notice} tone="success" onDismiss={() => setNotice('')} />
    {mayView && <section className="card inventory-card"><div className="card-heading"><h2>Stock</h2><label className="inventory-search"><span className="sr-only">Search items</span><input type="search" placeholder="Search products or codes" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div><div className="table-wrap"><table><thead><tr><th className="serial-column">Sr No.</th><th>Product</th><th>Item code</th><th>Quantity</th><th>Unit</th><th>Actions</th></tr></thead><tbody>{loading ? <tr><td colSpan={6} className="empty">Loading inventory…</td></tr> : filtered.length === 0 ? <tr><td colSpan={6} className="empty">{search ? 'No matching products found.' : 'No inventory entries yet. Select a product to add one.'}</td></tr> : filtered.map((item, index) => {
      const own = item.createdBy === current.id;
      return <tr key={item.id}><td className="serial-column">{index + 1}</td><td><strong>{item.name}</strong></td><td>{item.sku}</td><td><strong>{item.quantity.toLocaleString()}</strong></td><td>{item.unit}</td><td><div className="row-actions">{can(current, kind, 'update', own) && <ActionIconButton icon="edit" label="Edit quantity" onClick={() => openEdit(item)} />}{can(current, kind, 'delete', own) && <ActionIconButton icon="delete" label="Remove" onClick={() => void remove(item)} />}</div></td></tr>;
    })}</tbody></table></div></section>}
    {mayView && mayViewOrders && <section className="card inventory-card"><div className="card-heading"><h2>Pending work orders</h2><span className="count-pill">{pendingOrders.length} open</span></div><div className="table-wrap"><table><thead><tr><th className="serial-column">Sr No.</th><th>Order</th><th>Customer</th><th>Product</th><th>Ordered nos</th><th>Dispatched nos</th><th>Pending nos</th><th>Slug balance kg</th><th>Ready tubes nos</th><th>Tracking</th></tr></thead><tbody>{pendingOrders.length ? pendingOrders.map((order, index) => <tr key={order.id}><td className="serial-column">{index + 1}</td><td><strong>{order.orderNo}</strong></td><td>{order.customerName}</td><td>{order.productName}</td><td>{order.orderedNos.toLocaleString()}</td><td>{order.dispatchedNos.toLocaleString()}</td><td><strong>{order.pendingNos.toLocaleString()}</strong></td><td>{order.slugBalanceKg.toLocaleString()}</td><td>{order.readyNos.toLocaleString()}</td><td><Link className="inventory-order-link" to="/in-house/work-orders">View order</Link></td></tr>) : <tr><td colSpan={10} className="empty">No pending orders for this inventory.</td></tr>}</tbody></table></div></section>}
    {modalOpen && <Modal title={editing ? 'Edit quantity' : 'Add inventory'} onClose={closeModal}>
      <form className="modal-form" onSubmit={(event) => void submit(event)}>
        {editing ? <div className="inventory-selected-product"><span>Product</span><strong>{editing.name}</strong><small>{editing.sku} · {editing.unit}</small></div> : <div className="select-field"><span className="select-field-label">Product</span><SelectMenu label="Product" value={productId} placeholder={loadingProducts ? 'Loading products…' : 'Select a product'} disabled={loadingProducts} options={availableProducts.map((product) => ({ value: product.id, label: `${product.name} (${product.sku})` }))} onChange={setProductId} />{!loadingProducts && availableProducts.length === 0 && <span className="field-help">No available products. <Link to="/products">Add one in Product Master</Link>.</span>}</div>}
        <label>Quantity<input required type="number" min="0" step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
        <div className="form-actions"><ModalCloseButton>Cancel</ModalCloseButton><button className="button primary" disabled={busy || loadingProducts || (!editing && !productId)}>{busy ? 'Saving…' : editing ? 'Save quantity' : 'Add inventory'}</button></div>
      </form>
    </Modal>}
  </div>;
}
