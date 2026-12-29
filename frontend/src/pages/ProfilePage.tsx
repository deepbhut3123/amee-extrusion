import { useEffect, useState, type FormEvent } from 'react';
import { api, json } from '../api';
import { message } from '../access';
import type { CurrentUser } from '../types';
import Icon from '../components/Icon';
import ToastMessage from '../components/ToastMessage';

export default function ProfilePage({ current, onUpdated }: { current: CurrentUser; onUpdated: (user: CurrentUser) => void }) {
  const [name, setName] = useState(current.name);
  const [email, setEmail] = useState(current.email);
  const [emailPassword, setEmailPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [detailsBusy, setDetailsBusy] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [detailsNotice, setDetailsNotice] = useState('');
  const [passwordNotice, setPasswordNotice] = useState('');
  const emailChanged = email.trim().toLowerCase() !== current.email;

  useEffect(() => { setName(current.name); setEmail(current.email); }, [current.name, current.email]);

  async function saveDetails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setDetailsError(''); setDetailsNotice('');
    if (emailChanged && !emailPassword) { setDetailsError('Enter your current password to change your email address.'); return; }
    setDetailsBusy(true);
    try {
      const result = await api<{ user: CurrentUser }>('/auth/profile', json({ name: name.trim(), email: email.trim(), ...(emailChanged ? { currentPassword: emailPassword } : {}) }, 'PATCH'));
      onUpdated(result.user); setEmailPassword(''); setDetailsNotice('Profile updated successfully.');
    } catch (reason) { setDetailsError(message(reason)); }
    finally { setDetailsBusy(false); }
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPasswordError(''); setPasswordNotice('');
    if (newPassword !== confirmPassword) { setPasswordError('New passwords do not match.'); return; }
    if (newPassword === currentPassword) { setPasswordError('Choose a different new password.'); return; }
    setPasswordBusy(true);
    try {
      await api('/auth/password', json({ currentPassword, newPassword }, 'PATCH'));
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setPasswordNotice('Password updated successfully.');
    } catch (reason) { setPasswordError(message(reason)); }
    finally { setPasswordBusy(false); }
  }

  return <div className="content-grid profile-page">
    <div className="section-heading"><div><h1>My profile</h1></div></div>
    <ToastMessage message={detailsError} tone="error" onDismiss={() => setDetailsError('')} />
    <ToastMessage message={passwordError} tone="error" onDismiss={() => setPasswordError('')} />
    <ToastMessage message={detailsNotice} tone="success" onDismiss={() => setDetailsNotice('')} />
    <ToastMessage message={passwordNotice} tone="success" onDismiss={() => setPasswordNotice('')} />
    <div className="profile-banner"><span className="profile-banner-avatar">{current.name.slice(0, 1).toUpperCase()}</span><span><strong>{current.name}</strong><small>{current.roleName}</small></span></div>
    <div className="profile-grid"><section className="card profile-card"><div className="profile-card-heading"><span className="profile-card-icon"><Icon name="profile" size={21} /></span><div><h2>Personal information</h2></div></div><form onSubmit={(event) => void saveDetails(event)} className="profile-form"><label>Full name<input required maxLength={120} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} /></label><label>Email address<input required type="email" maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>{emailChanged && <label>Current password <span className="field-help">Required to change your email address</span><input required type="password" autoComplete="current-password" value={emailPassword} onChange={(event) => setEmailPassword(event.target.value)} /></label>}<div className="profile-form-actions"><button className="button primary" disabled={detailsBusy}>{detailsBusy ? 'Saving…' : 'Save changes'}</button></div></form></section>
    <section className="card profile-card"><div className="profile-card-heading"><span className="profile-card-icon violet"><Icon name="lock" size={21} /></span><div><h2>Change password</h2></div></div><form onSubmit={(event) => void savePassword(event)} className="profile-form"><label>Current password<input required type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><label>New password<input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /><span className="field-help">At least 8 characters</span></label><label>Confirm new password<input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label><div className="profile-form-actions"><button className="button primary" disabled={passwordBusy}>{passwordBusy ? 'Updating…' : 'Update password'}</button></div></form></section></div>
  </div>;
}
