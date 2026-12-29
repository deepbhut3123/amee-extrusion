import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { can, message } from '../access';
import { api, json } from '../api';
import ActionIconButton from '../components/ActionIconButton';
import Modal, { ModalCloseButton } from '../components/Modal';
import SelectMenu from '../components/SelectMenu';
import ToastMessage from '../components/ToastMessage';
import type { CurrentUser, ProductionStage, WorkOrder, WorkOrderMovementType, WorkOrderProductOption } from '../types';

type OrderForm = { orderNo: string; customerId: string; productId: string; orderedNos: string; dueDate: string; notes: string };
type RecordableActivity = Exclude<WorkOrderMovementType, 'production'>;
const emptyForm: OrderForm = { orderNo: '', customerId: '', productId: '', orderedNos: '', dueDate: '', notes: '' };
const stages: ProductionStage[] = ['extrusion', 'annealing', 'lacquering', 'printing', 'latexing'];
const stageNames: Record<ProductionStage, string> = {
  extrusion: 'Extrusion', annealing: 'Annealing', lacquering: 'Lacquering', printing: 'Printing', latexing: 'Latexing',
};
const activityLabels: Record<WorkOrderMovementType, string> = {
  slugPurchase: 'Purchase slugs', slugConsumption: 'Use slugs', production: 'Finished tubes (previous records)',
  extrusion: 'Extrusion', annealing: 'Move to Annealing', lacquering: 'Move to Lacquering',
  printing: 'Move to Printing', latexing: 'Move to Latexing', dispatch: 'Dispatch tubes',
};
const activityOptions = (Object.keys(activityLabels) as WorkOrderMovementType[])
  .filter((type): type is RecordableActivity => type !== 'production')
  .map((type) => ({ value: type, label: activityLabels[type] }));
const statusLabel = (status: WorkOrder['status']) => status === 'inProgress' ? 'In progress' : status === 'completed' ? 'Completed' : 'Pending';
const isSlugActivity = (type: WorkOrderMovementType) => type === 'slugPurchase' || type === 'slugConsumption';
const total = (orders: WorkOrder[], getValue: (order: WorkOrder) => number) => orders.reduce((sum, order) => sum + getValue(order), 0);

export default function WorkOrdersPage({ current, production = false }: { current: CurrentUser; production?: boolean }) {
  const [searchParams] = useSearchParams();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [customers, setCustomers] = useState<{ id: string; name: string }[]>([]);
  const [products, setProducts] = useState<WorkOrderProductOption[]>([]);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<WorkOrder | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<OrderForm>(emptyForm);
  const [selected, setSelected] = useState<WorkOrder | null>(null);
  const [activityType, setActivityType] = useState<RecordableActivity>('slugPurchase');
  const [activityAmount, setActivityAmount] = useState('');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const rule = current.permissions.workOrders;
  const mayView = Boolean(rule?.view && (rule.own || rule.all));
  const mayCreate = Boolean(rule?.create);

  async function load() {
    if (!mayView) return;
    setLoading(true);
    try {
      const next = await api<WorkOrder[]>('/work-orders');
      setOrders(next);
      setSelected((previous) => previous ? next.find((order) => order.id === previous.id) ?? null : production && searchParams.get('order') ? next.find((order) => order.id === searchParams.get('order')) ?? null : null);
      setError('');
    }
    catch (reason) { setError(message(reason)); }
    finally { setLoading(false); }
  }
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 30000);
    return () => window.clearInterval(timer);
  }, [current]);

  async function openAdd() {
    setEditing(null); setForm(emptyForm); setFormError(''); setFormOpen(true); setLoadingOptions(true);
    try {
      const [customerOptions, productOptions] = await Promise.all([
        api<{ id: string; name: string }[]>('/customers/options'),
        api<WorkOrderProductOption[]>('/work-orders/options'),
      ]);
      setCustomers(customerOptions); setProducts(productOptions);
    } catch (reason) { setFormError(message(reason)); }
    finally { setLoadingOptions(false); }
  }
  function openEdit(order: WorkOrder) {
    setEditing(order);
    setForm({ orderNo: order.orderNo, customerId: order.customerId, productId: order.productId, orderedNos: String(order.orderedNos), dueDate: order.dueDate?.slice(0, 10) ?? '', notes: order.notes });
    setFormError(''); setFormOpen(true);
  }
  function closeForm() { setFormOpen(false); setEditing(null); setFormError(''); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing && (!form.customerId || !form.productId)) { setFormError('Select a customer and product.'); return; }
    setBusy(true); setFormError(''); setNotice('');
    try {
      const payload = { orderNo: form.orderNo.trim(), orderedNos: Number(form.orderedNos), dueDate: form.dueDate, notes: form.notes.trim(), ...(editing ? {} : { customerId: form.customerId, productId: form.productId }) };
      await api(editing ? '/work-orders/' + editing.id : '/work-orders', json(payload, editing ? 'PATCH' : 'POST'));
      closeForm(); setNotice(editing ? 'Work order updated.' : 'Work order created and added to pending inventory orders.'); await load();
    } catch (reason) { setFormError(message(reason)); }
    finally { setBusy(false); }
  }

  async function recordActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setBusy(true); setFormError(''); setNotice('');
    try {
      const updated = await api<WorkOrder>('/work-orders/' + selected.id + '/movements', json({ type: activityType, amount: Number(activityAmount) }, 'POST'));
      setOrders((existing) => existing.map((order) => order.id === updated.id ? updated : order));
      setSelected(updated); setActivityAmount(''); setNotice(activityLabels[activityType] + ' recorded.');
    } catch (reason) { setFormError(message(reason)); }
    finally { setBusy(false); }
  }

  async function remove(order: WorkOrder) {
    if (!window.confirm('Delete work order ' + order.orderNo + '?')) return;
    setError(''); setNotice('');
    try { await api('/work-orders/' + order.id, { method: 'DELETE' }); setNotice('Work order deleted.'); await load(); }
    catch (reason) { setError(message(reason)); }
  }

  const filtered = orders.filter((order) => (order.orderNo + ' ' + order.customerName + ' ' + order.productName + ' ' + order.productSku).toLowerCase().includes(search.trim().toLowerCase()));
  const mayUpdateSelected = selected ? can(current, 'workOrders', 'update', selected.createdBy === current.id) || can(current, 'inHouse', 'update', selected.createdBy === current.id) : false;
  const previousStage = stages[stages.indexOf(activityType as ProductionStage) - 1];
  const availableNos = selected && previousStage ? selected.stageStock[previousStage] : selected && activityType === 'dispatch' ? selected.readyNos : null;

  return <div className="content-grid work-orders-page">
    <div className="section-heading"><h1>{production ? 'Production Stages' : 'Work Orders'}</h1><div className="heading-actions">{mayView && <span className="count-pill">{orders.length} orders</span>}{!production && mayCreate && <button type="button" className="button primary" onClick={() => void openAdd()}>Add work order</button>}</div></div>
    <ToastMessage message={error} tone="error" onDismiss={() => setError('')} />
    <ToastMessage message={formError} tone="error" onDismiss={() => setFormError('')} />
    <ToastMessage message={notice} tone="success" onDismiss={() => setNotice('')} />

    {production && mayView && <section className="card stage-summary">
      <div className="card-heading"><div><h2>Tube stock by stage</h2><p>Current nos across work orders you can view. Transfers reduce the previous stage.</p></div></div>
      <div className="stage-summary-grid">
        {stages.map((stage) => <div className="stage-summary-item" key={stage}><span>{stageNames[stage]}</span><strong>{total(orders, (order) => order.stageStock[stage]).toLocaleString()}</strong><small>nos</small></div>)}
        <div className="stage-summary-item dispatched"><span>Dispatched</span><strong>{total(orders, (order) => order.dispatchedNos).toLocaleString()}</strong><small>nos</small></div>
      </div>
    </section>}

    {mayView && <section className="card inventory-card">
      <div className="card-heading"><h2>{production ? 'Stage balances' : 'Order list'}</h2><label className="inventory-search"><span className="sr-only">Search work orders</span><input type="search" placeholder="Search order or customer" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div>
      <div className="table-wrap"><table className={production ? 'work-orders-table' : 'order-list-table'}><thead><tr><th className="serial-column">Sr No.</th><th>Order</th><th>Customer</th><th>Product</th><th>Ordered</th><th>Pending</th>{production && stages.map((stage) => <th key={stage}>{stageNames[stage]}</th>)}<th>Dispatched</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {loading ? <tr><td colSpan={production ? 14 : 9} className="empty">Loading work orders…</td></tr> : filtered.length === 0 ? <tr><td colSpan={production ? 14 : 9} className="empty">{search ? 'No matching work orders.' : 'No work orders yet.'}</td></tr> : filtered.map((order, index) => {
          const own = order.createdBy === current.id;
          return <tr key={order.id}><td className="serial-column">{index + 1}</td><td><strong>{order.orderNo}</strong>{order.dueDate && <small className="table-subtext">Due {new Date(order.dueDate).toLocaleDateString()}</small>}</td><td>{order.customerName}</td><td><strong>{order.productName}</strong><small className="table-subtext">{order.productSku}</small></td><td>{order.orderedNos.toLocaleString()}</td><td><strong>{order.pendingNos.toLocaleString()}</strong></td>{production && stages.map((stage) => <td key={stage} className="stage-number">{order.stageStock[stage].toLocaleString()}</td>)}<td>{order.dispatchedNos.toLocaleString()}</td><td><span className={'order-status order-status-' + order.status}>{statusLabel(order.status)}</span></td><td><div className="row-actions"><button type="button" className="order-track-button" onClick={() => { setSelected(order); setActivityType('slugPurchase'); setActivityAmount(''); setFormError(''); }}>{production ? 'Update stages' : 'Details'}</button>{!production && can(current, 'workOrders', 'update', own) && <ActionIconButton icon="edit" label="Edit" onClick={() => openEdit(order)} />}{!production && can(current, 'workOrders', 'delete', own) && !order.movements.length && <ActionIconButton icon="delete" label="Delete" onClick={() => void remove(order)} />}</div></td></tr>;
        })}
      </tbody></table></div>
    </section>}

    {!production && formOpen && <Modal title={editing ? 'Edit work order' : 'Add work order'} onClose={closeForm} wide>
      <form className="field-grid" onSubmit={(event) => void submit(event)}>
        <label>Order number<input required maxLength={80} value={form.orderNo} onChange={(event) => setForm({ ...form, orderNo: event.target.value })} placeholder="e.g. WO-001" /></label>
        <label>Ordered tubes (nos)<input required type="number" min="1" step="1" value={form.orderedNos} onChange={(event) => setForm({ ...form, orderedNos: event.target.value })} /></label>
        {editing ? <><div className="inventory-selected-product"><span>Customer</span><strong>{editing.customerName}</strong></div><div className="inventory-selected-product"><span>Product</span><strong>{editing.productName}</strong><small>In House</small></div></> : <>
          <div className="select-field"><span className="select-field-label">Customer</span><SelectMenu label="Customer" value={form.customerId} placeholder={loadingOptions ? 'Loading customers…' : 'Select a customer'} disabled={loadingOptions} options={customers.map((customer) => ({ value: customer.id, label: customer.name }))} onChange={(customerId) => setForm({ ...form, customerId })} />{!loadingOptions && !customers.length && <span className="field-help">No customers yet. <Link to="/customers">Add a customer</Link>.</span>}</div>
          <div className="select-field"><span className="select-field-label">Product</span><SelectMenu label="Product" value={form.productId} placeholder={loadingOptions ? 'Loading products…' : 'Select an In House product'} disabled={loadingOptions} options={products.map((product) => ({ value: product.id, label: product.name + ' (' + product.sku + ') · In House' }))} onChange={(productId) => setForm({ ...form, productId })} /></div>
        </>}
        <label>Due date<input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></label>
        <label>Notes<input maxLength={500} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Optional" /></label>
        <div className="form-actions"><ModalCloseButton>Cancel</ModalCloseButton><button className="button primary" disabled={busy || loadingOptions || (!editing && (!form.customerId || !form.productId))}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add work order'}</button></div>
      </form>
    </Modal>}

    {selected && <Modal title={'Work order ' + selected.orderNo} onClose={() => { setSelected(null); setFormError(''); }} wide className="work-order-modal">
      <div className="work-order-meta"><strong>{selected.customerName}</strong><span>{selected.productName} · In House</span><span className={'order-status order-status-' + selected.status}>{statusLabel(selected.status)}</span></div>
      <div className="work-order-metrics">
        <div><span>Ordered</span><strong>{selected.orderedNos.toLocaleString()} nos</strong></div>
        <div><span>Pending</span><strong>{selected.pendingNos.toLocaleString()} nos</strong></div>
        <div><span>Slug purchased</span><strong>{selected.slugPurchasedKg.toLocaleString()} kg</strong></div>
        <div><span>Slug balance</span><strong>{selected.slugBalanceKg.toLocaleString()} kg</strong></div>
        <div><span>Ready to dispatch</span><strong>{selected.readyNos.toLocaleString()} nos</strong></div>
        <div><span>Dispatched</span><strong>{selected.dispatchedNos.toLocaleString()} nos</strong></div>
      </div>
      {production && <div className="stage-detail"><h3>Current tube stock</h3><div className="stage-detail-grid">{stages.map((stage) => <div key={stage}><span>{stageNames[stage]}</span><strong>{selected.stageStock[stage].toLocaleString()} nos</strong></div>)}</div></div>}
      {production && mayUpdateSelected && <form className="work-order-activity-form" onSubmit={(event) => void recordActivity(event)}>
        <h3>Record daily activity</h3><p>Enter the completed quantity for a stage. It moves from the previous stage into the selected stage.</p>
        <div className="work-order-activity-fields">
          <div className="select-field"><span className="select-field-label">Activity</span><SelectMenu label="Activity" value={activityType} options={activityOptions} onChange={(value) => { setActivityType(value as RecordableActivity); setActivityAmount(''); }} /></div>
          <label>Amount ({isSlugActivity(activityType) ? 'kg' : 'nos'})<input required type="number" min={isSlugActivity(activityType) ? '0.001' : '1'} step={isSlugActivity(activityType) ? '0.001' : '1'} value={activityAmount} onChange={(event) => setActivityAmount(event.target.value)} /></label>
          <button className="button primary" disabled={busy}>{busy ? 'Saving…' : 'Record'}</button>
        </div>
        {availableNos !== null && <small className="field-help">{availableNos.toLocaleString()} nos available from {previousStage ? stageNames[previousStage] : 'Latexing'}.</small>}
        {activityType === 'extrusion' && <small className="field-help">Record slug use in kg separately. Tubes per kg can be added after the yield is known.</small>}
      </form>}
      {production && <div className="work-order-history"><h3>Daily activity history</h3>{selected.movements.length ? <ol>{[...selected.movements].reverse().map((movement, index) => <li key={movement.recordedAt + '-' + index}><strong>{activityLabels[movement.type]}</strong><span>{movement.amount.toLocaleString()} {isSlugActivity(movement.type) ? 'kg' : 'nos'}</span><small>by {movement.recordedByName ?? 'User'}</small><time>{new Date(movement.recordedAt).toLocaleString()}</time></li>)}</ol> : <p>No activity recorded yet.</p>}</div>}
      {!production && <div className="form-actions"><Link className="button primary" to={"/in-house/production-stages?order=" + selected.id}>Manage stages</Link></div>}
    </Modal>}
  </div>;
}
