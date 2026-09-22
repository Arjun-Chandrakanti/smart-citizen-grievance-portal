import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  MapPin, 
  Calendar, 
  Search, 
  PlusCircle, 
  RefreshCw, 
  Filter, 
  Star,
  ExternalLink,
  ChevronRight
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { Grievance, GrievanceStatus } from '../../types.ts';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';
import { EmptyState } from '../../components/common/EmptyState.tsx';
import { GrievanceDetailModal } from '../../components/common/GrievanceDetailModal.tsx';
import type { CitizenTab } from '../../components/layout/CitizenLayout.tsx';

interface MyGrievancesPageProps {
  onNavigate: (tab: CitizenTab) => void;
  initialSelectedId?: string;
}

export const MyGrievancesPage: React.FC<MyGrievancesPageProps> = ({
  onNavigate,
  initialSelectedId
}) => {
  const [grievances, setGrievances] = useState<Grievance[]>([]);
  const [filteredGrievances, setFilteredGrievances] = useState<Grievance[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [selectedGrievance, setSelectedGrievance] = useState<Grievance | null>(null);

  const fetchGrievances = async () => {
    try {
      setIsLoading(true);
      const list = await apiClient.getCitizenGrievances();
      setGrievances(list);

      if (initialSelectedId) {
        const found = list.find(g => g.id === initialSelectedId);
        if (found) setSelectedGrievance(found);
      }
    } catch (err) {
      console.error('Failed to load citizen grievances:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchGrievances();
  }, [initialSelectedId]);

  // Apply local filtering
  useEffect(() => {
    let result = [...grievances];

    if (statusFilter !== 'ALL') {
      result = result.filter(g => g.status === statusFilter);
    }

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      result = result.filter(g =>
        g.trackingId.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.categoryName.toLowerCase().includes(q) ||
        g.wardArea.toLowerCase().includes(q)
      );
    }

    setFilteredGrievances(result);
  }, [grievances, searchTerm, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Grievances</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Complete record of your registered civic issues and real-time status updates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('lodge')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            Lodge Grievance
          </button>
          <button
            type="button"
            onClick={fetchGrievances}
            title="Refresh list"
            className="p-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl transition-colors cursor-pointer shadow-xs"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative w-full sm:w-80">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by ID, keyword, ward..."
            className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400 shrink-0" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer w-full sm:w-auto"
          >
            <option value="ALL">All Statuses</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="UNDER REVIEW">Under Review</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="IN PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>
        </div>
      </div>

      {/* Grievances List or Empty State */}
      {filteredGrievances.length === 0 ? (
        <EmptyState
          title="No grievances found."
          description={
            grievances.length === 0
              ? "You haven't submitted any grievances yet. Any complaints you lodge will appear here."
              : "No grievances match your current search or status filter."
          }
          actionButton={
            grievances.length === 0 ? (
              <button
                type="button"
                onClick={() => onNavigate('lodge')}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <PlusCircle className="w-4 h-4" />
                Lodge Grievance Now
              </button>
            ) : (
              <button
                type="button"
                onClick={() => { setSearchTerm(''); setStatusFilter('ALL'); }}
                className="px-3 py-1.5 text-xs text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
              >
                Clear Filters
              </button>
            )
          }
        />
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs divide-y divide-slate-100">
          {filteredGrievances.map((item) => (
            <div
              key={item.id}
              className="p-5 hover:bg-slate-50/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-sm text-slate-900">
                    {item.trackingId}
                  </span>
                  <StatusBadge status={item.status} size="sm" />
                  <SlaBadge slaStatus={item.slaStatus} dueAt={item.slaDueAt} />
                  {item.feedbackRating && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                      <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                      Rated {item.feedbackRating}/5
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-semibold text-slate-800">{item.categoryName}</h3>
                <p className="text-xs text-slate-600 line-clamp-2 max-w-3xl leading-relaxed">
                  {item.description}
                </p>

                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400 pt-1">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {item.locationAddress} ({item.wardArea})
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                  <span>Dept: {item.departmentName || 'General Civic'}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedGrievance(item)}
                  className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                >
                  View Details & Timeline
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Detail View */}
      <GrievanceDetailModal
        grievance={selectedGrievance}
        onClose={() => setSelectedGrievance(null)}
        currentUserRole="CITIZEN"
        onRefresh={fetchGrievances}
      />
    </div>
  );
};
