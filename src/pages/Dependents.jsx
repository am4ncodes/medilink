import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, Plus, Edit, Trash2, Calendar, HeartPulse, AlertTriangle,
  ChevronRight, Search, Download,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useData } from '../context/DataContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { PageHero, Modal, Field, Badge, EmptyState, Breadcrumbs, cx, Spinner } from '../components/ui.jsx';
import { api, fmtDate, downloadCsv, todayISO, load, save, uid } from '../utils.js';
import { isApiOnline, apiPost, apiGet, apiPatch, apiDelete } from '../api.js';

const RELATIONSHIPS = ['child', 'parent', 'spouse', 'other'];
const GENDERS = ['male', 'female', 'other'];

export default function Dependents() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [dependents, setDependents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [form, setForm] = useState(initialForm());
  const [errors, setErrors] = useState({});
  const [search, setSearch] = useState('');

  useEffect(() => {
    loadDependents();
  }, []);

  async function loadDependents() {
    setLoading(true);
    try {
      if (isApiOnline()) {
        const res = await apiGet('/dependents');
        if (res?.dependents) {
          setDependents(res.dependents);
          setLoading(false);
          return;
        }
      }
      // Fallback to localStorage
      const local = load('medilink-dependents', []);
      setDependents(local);
    } catch (e) {
      console.error('Failed to load dependents:', e);
      const local = load('medilink-dependents', []);
      setDependents(local);
    } finally {
      setLoading(false);
    }
  }

  async function saveDependentsLocal() {
    save('medilink-dependents', dependents);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Name is required.';
    if (!form.relationship) errs.relationship = 'Relationship is required.';
    if (form.dob && form.dob > todayISO()) errs.dob = 'Date of birth cannot be in the future.';
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const isEdit = !!editing;
    try {
      if (isApiOnline()) {
        if (isEdit) {
          const res = await apiPatch(`/dependents/${editing.id}`, form);
          if (res?.error) throw new Error(res.error);
          setDependents(dependents.map(d => d.id === editing.id ? { ...d, ...res.dependent } : d));
        } else {
          const res = await apiPost('/dependents', form);
          if (res?.error) throw new Error(res.error);
          setDependents([res.dependent, ...dependents]);
        }
      } else {
        const dep = { ...form, id: editing?.id || uid(), userId: user.id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
        if (isEdit) {
          setDependents(dependents.map(d => d.id === editing.id ? dep : d));
        } else {
          setDependents([dep, ...dependents]);
        }
      }
      await saveDependentsLocal();
      showToast(isEdit ? 'Dependent updated' : 'Dependent added', 'success');
      setEditing(null);
      setForm(initialForm());
    } catch (e) {
      showToast(e.message || 'Failed to save', 'error');
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      if (isApiOnline()) {
        const res = await apiDelete(`/dependents/${deleting.id}`);
        if (res?.error) throw new Error(res.error);
      }
      setDependents(dependents.filter(d => d.id !== deleting.id));
      await saveDependentsLocal();
      showToast('Dependent removed', 'success');
    } catch (e) {
      showToast(e.message || 'Failed to delete', 'error');
    } finally {
      setDeleting(null);
    }
  }

  function startEdit(dep) {
    setEditing(dep);
    setForm({ ...dep, dob: dep.dob || '' });
  }

  function startDelete(dep) {
    setDeleting(dep);
  }

  function resetForm() {
    setEditing(null);
    setForm(initialForm());
    setErrors({});
  }

  const filtered = dependents.filter(d =>
    d.name.toLowerCase().includes(search.toLowerCase()) ||
    d.relationship.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <PageHero
        eyebrow="Family Care"
        title="Manage dependents and family profiles"
        lead="Track health information for children, parents, or other family members. Book appointments and view records on their behalf."
        crumbs={[['Home', '/'], ['Patients', '/patients'], ['Dependents', '/dependents']]}
      >
        <button className="button" onClick={() => setEditing(null) || setForm(initialForm())}>
          <Plus size={16} /> Add Dependent
        </button>
      </PageHero>

      <section className="section">
        <div className="filterBar">
          <label className="searchInline wide" htmlFor="dep-search">
            <Search size={14} aria-hidden="true" />
            <input id="dep-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search dependents…" aria-label="Search dependents" />
          </label>
          {dependents.length > 0 && (
            <button className="button small secondary" onClick={() => {
              downloadCsv('medilink-dependents.csv', [
                ['Name', 'Relationship', 'DOB', 'Gender', 'Blood Group', 'Allergies', 'Medications', 'Conditions'],
                ...dependents.map(d => [d.name, d.relationship, d.dob || '', d.gender || '', d.bloodGroup || '', d.allergies || '', d.medications || '', d.conditions || '']),
              ]);
              showToast('Dependents exported as CSV', 'success');
            }}>
              <Download size={14} /> Export
            </button>
          )}
        </div>

        {loading ? (
          <Spinner label="Loading dependents…" />
        ) : filtered.length === 0 ? (
          <EmptyState icon={Users} title={search ? `No dependents match "${search}"` : 'No dependents yet'} hint="Add your first family member to get started.">
            <button className="button small" onClick={() => setEditing(null) || setForm(initialForm())}>Add Dependent</button>
          </EmptyState>
        ) : (
          <div className="dependentGrid">
            {filtered.map(dep => (
              <article className="dependentCard" key={dep.id}>
                <div className="avatar lg">{dep.name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()}</div>
                <h3>{dep.name}</h3>
                <Badge tone={dep.relationship === 'child' ? 'info' : dep.relationship === 'parent' ? 'warn' : ''}>{dep.relationship}</Badge>
                {dep.dob && <p><Calendar size={14} /> Born {fmtDate(dep.dob)} ({calculateAge(dep.dob)})</p>}
                {dep.gender && <p><HeartPulse size={14} /> {dep.gender}</p>}
                {dep.bloodGroup && <p>Blood group: <b>{dep.bloodGroup}</b></p>}
                {dep.allergies && <p className="alert"><AlertTriangle size={13} /> Allergies: {dep.allergies}</p>}
                {dep.medications && <p>Medications: {dep.medications}</p>}
                {dep.conditions && <p>Conditions: {dep.conditions}</p>}
                <div className="cardFoot">
                  <button className="button small secondary" onClick={() => startEdit(dep)}><Edit size={14} /> Edit</button>
                  <button className="button small danger" onClick={() => startDelete(dep)}><Trash2 size={14} /> Remove</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Add/Edit Modal */}
      {editing !== null && (
        <Modal open onClose={resetForm} title={editing ? 'Edit Dependent' : 'Add Dependent'}>
          <form onSubmit={handleSubmit}>
            <Field id="dep-name" label="Full name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} error={errors.name} autoFocus />
            <Field id="dep-relationship" label="Relationship" as="select" value={form.relationship} onChange={e => setForm(f => ({ ...f, relationship: e.target.value }))} error={errors.relationship} options={RELATIONSHIPS.map(r => r.charAt(0).toUpperCase() + r.slice(1))} />
            <div className="twoCol">
              <Field id="dep-dob" label="Date of birth" type="date" value={form.dob} onChange={e => setForm(f => ({ ...f, dob: e.target.value }))} error={errors.dob} max={todayISO()} />
              <Field id="dep-gender" label="Gender" as="select" value={form.gender || ''} onChange={e => setForm(f => ({ ...f, gender: e.target.value }))} options={['', ...GENDERS.map(g => g.charAt(0).toUpperCase() + g.slice(1))]} />
            </div>
            <Field id="dep-blood" label="Blood group" as="select" value={form.bloodGroup || ''} onChange={e => setForm(f => ({ ...f, bloodGroup: e.target.value }))} options={['', 'A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−']} />
            <Field id="dep-allergies" label="Allergies" as="textarea" rows={2} value={form.allergies || ''} onChange={e => setForm(f => ({ ...f, allergies: e.target.value }))} placeholder="e.g. Penicillin, Peanuts" />
            <Field id="dep-meds" label="Current medications" as="textarea" rows={2} value={form.medications || ''} onChange={e => setForm(f => ({ ...f, medications: e.target.value }))} placeholder="e.g. Lisinopril 10mg daily" />
            <Field id="dep-conditions" label="Medical conditions" as="textarea" rows={2} value={form.conditions || ''} onChange={e => setForm(f => ({ ...f, conditions: e.target.value }))} placeholder="e.g. Asthma, Diabetes" />
            <Field id="dep-notes" label="Notes" as="textarea" rows={3} value={form.notes || ''} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} placeholder="Additional notes for care team" />
            <div className="actions">
              <button className="button secondary" type="button" onClick={resetForm}>Cancel</button>
              <button className="button" type="submit">{editing ? 'Save Changes' : 'Add Dependent'}</button>
            </div>
          </form>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      {deleting && (
        <Modal open onClose={() => setDeleting(null)} title="Remove Dependent?">
          <p>Are you sure you want to remove <b>{deleting.name}</b>? This action cannot be undone.</p>
          <div className="actions">
            <button className="button danger" onClick={handleDelete}><Trash2 size={15} /> Yes, remove</button>
            <button className="button secondary" onClick={() => setDeleting(null)}>Cancel</button>
          </div>
        </Modal>
      )}
    </>
  );
}

function initialForm() {
  return { name: '', relationship: 'child', dob: '', gender: '', bloodGroup: '', allergies: '', medications: '', conditions: '', notes: '' };
}

function calculateAge(dob) {
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age + (age === 1 ? ' year' : ' years');
}