import React, { useState, useEffect } from 'react';
import { Layers, Clock, Plus, RefreshCw, CheckCircle2, AlertCircle, Save } from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { Category, Department } from '../../types.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';

export const AdminCategoriesPage: React.FC = () => {
  const { t } = useLanguage();
  const [categories, setCategories] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  // New Category form
  const [newCat, setNewCat] = useState({ name: '', departmentId: '', slaDays: 3, description: '' });
  const [error, setError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  // In-line SLA editing state
  const [slaInputs, setSlaInputs] = useState<Record<string, number>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedSuccessId, setSavedSuccessId] = useState<string | null>(null);

  const fetchCats = async () => {
    try {
      setIsLoading(true);
      const [cats, depts] = await Promise.all([
        apiClient.getAdminCategories(),
        apiClient.getAdminDepartments().catch(() => [])
      ]);
      setCategories(cats);
      setDepartments(depts);

      const inputs: Record<string, number> = {};
      cats.forEach(c => { inputs[c.id] = c.slaDays; });
      setSlaInputs(inputs);

      if (depts.length > 0 && !newCat.departmentId) {
        setNewCat(prev => ({ ...prev, departmentId: depts[0].id }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCats();
  }, []);

  const handleUpdateSla = async (categoryId: string) => {
    const days = slaInputs[categoryId];
    if (days === undefined || days < 1) return;

    setSavingId(categoryId);
    setSavedSuccessId(null);
    setPageError(null);

    try {
      await apiClient.updateCategorySla(categoryId, days);
      setSavedSuccessId(categoryId);
      setTimeout(() => setSavedSuccessId(null), 3000);
      fetchCats();
    } catch (err: any) {
      setPageError(err.message || t('failedToUpdateSla', 'Failed to update SLA.'));
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      await apiClient.createCategory(newCat);
      setShowAddModal(false);
      setNewCat({ name: '', departmentId: departments[0]?.id || '', slaDays: 3, description: '' });
      fetchCats();
    } catch (err: any) {
      setError(err.message || t('failedToCreateCategory', 'Failed to create category.'));
    }
  };

  return (
    <div className="space-y-6">
      {pageError && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{pageError}</span>
          </div>
          <button
            type="button"
            onClick={() => setPageError(null)}
            className="text-rose-600 hover:text-rose-800 text-xs font-semibold cursor-pointer"
          >
            {t('dismiss', 'Dismiss')}
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('categoriesTitle', 'Civic Categories & SLA Targets')}</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {t('categoriesSubtitle', 'Configure grievance classifications and tune Service Level Agreement (SLA) turnaround days.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t('addCategory', 'Add Category')}
          </button>
          <button
            type="button"
            onClick={fetchCats}
            className="p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl transition-colors shadow-xs cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Categories Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {categories.map((cat) => (
          <div key={cat.id} className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col justify-between space-y-4 transition-colors">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded border border-indigo-100 dark:border-indigo-800">
                  {cat.departmentName || t('generalCivic', 'General Civic')}
                </span>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">ID: {cat.id.slice(0, 8)}</span>
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">{cat.name}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">{cat.description}</p>
            </div>

            {/* SLA Adjustment Section */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-100 dark:border-slate-700">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block mb-1.5 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                {t('slaTurnaroundDays', 'SLA Turnaround (Days)')}:
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={slaInputs[cat.id] !== undefined ? slaInputs[cat.id] : cat.slaDays}
                  onChange={(e) => setSlaInputs({
                    ...slaInputs,
                    [cat.id]: parseInt(e.target.value) || 1
                  })}
                  className="w-20 px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => handleUpdateSla(cat.id)}
                  disabled={savingId === cat.id}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1 shadow-xs cursor-pointer transition-colors"
                >
                  <Save className="w-3 h-3" />
                  {savingId === cat.id ? t('saving', 'Saving...') : t('updateSla', 'Update SLA')}
                </button>
              </div>

              {savedSuccessId === cat.id && (
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> {t('slaUpdatedSuccess', 'SLA turnaround updated successfully!')}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150 transition-colors">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900/60">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">{t('addCategory', 'Add New Grievance Category')}</h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="p-6 space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t('categoryTitle', 'Category Title')} *</label>
                <input
                  type="text"
                  required
                  value={newCat.name}
                  onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                  placeholder={t('hazardousTreeTrimmingExample', 'e.g. Hazardous Tree Trimming')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t('assignDepartment', 'Assign Department')} *</label>
                <select
                  value={newCat.departmentId}
                  onChange={(e) => setNewCat({ ...newCat, departmentId: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white cursor-pointer"
                  required
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t('defaultSlaDays', 'Default SLA Target (Days)')} *</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  required
                  value={newCat.slaDays}
                  onChange={(e) => setNewCat({ ...newCat, slaDays: parseInt(e.target.value) || 1 })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t('description', 'Description')}</label>
                <textarea
                  rows={2}
                  value={newCat.description}
                  onChange={(e) => setNewCat({ ...newCat, description: e.target.value })}
                  placeholder={t('catDescPlaceholder', 'What types of citizen complaints fall under this?')}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                >
                  {t('cancel', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer transition-colors"
                >
                  {t('createCategory', 'Create Category')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

