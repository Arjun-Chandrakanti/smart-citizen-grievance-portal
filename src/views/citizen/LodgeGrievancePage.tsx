import React, { useState, useEffect } from 'react';
import { 
  PlusCircle, 
  MapPin, 
  UploadCloud, 
  CheckCircle2, 
  AlertCircle, 
  Navigation, 
  Clock, 
  Image as ImageIcon,
  X,
  ArrowRight
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import type { Category, Grievance } from '../../types.ts';
import type { CitizenTab } from '../../components/layout/CitizenLayout.tsx';

interface LodgeGrievancePageProps {
  onNavigate: (tab: CitizenTab) => void;
  onSelectGrievance: (id: string) => void;
}

export const LodgeGrievancePage: React.FC<LodgeGrievancePageProps> = ({
  onNavigate,
  onSelectGrievance
}) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [wardArea, setWardArea] = useState('');
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [locationSuccess, setLocationSuccess] = useState(false);

  // Evidence upload
  const [evidencePreview, setEvidencePreview] = useState<string | null>(null);
  const [evidenceBase64, setEvidenceBase64] = useState<string | null>(null);
  const [evidenceFileName, setEvidenceFileName] = useState<string>('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdGrievance, setCreatedGrievance] = useState<Grievance | null>(null);

  useEffect(() => {
    apiClient.getPublicCategories().then(cats => {
      setCategories(cats);
      if (cats.length > 0) {
        setSelectedCategoryId(cats[0].id);
      }
    }).catch(() => {});
  }, []);

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }

    setIsGettingLocation(true);
    setLocationSuccess(false);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(parseFloat(position.coords.latitude.toFixed(6)));
        setLongitude(parseFloat(position.coords.longitude.toFixed(6)));
        setIsGettingLocation(false);
        setLocationSuccess(true);
      },
      (err) => {
        console.warn('Geolocation error:', err);
        setIsGettingLocation(false);
        alert('Could not retrieve GPS coordinates. Please ensure location permissions are enabled.');
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file (JPEG, PNG, WebP).');
      return;
    }

    setEvidenceFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setEvidencePreview(base64);
      setEvidenceBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const removeEvidence = () => {
    setEvidencePreview(null);
    setEvidenceBase64(null);
    setEvidenceFileName('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedCategoryId) {
      setError('Please select a complaint category.');
      return;
    }
    if (description.trim().length < 15) {
      setError('Please provide a detailed description (minimum 15 characters).');
      return;
    }
    if (!locationAddress.trim()) {
      setError('Please enter the street address or location details.');
      return;
    }
    if (!wardArea.trim()) {
      setError('Please specify the Ward or Municipal Area.');
      return;
    }

    setIsLoading(true);

    try {
      let finalEvidenceUrl: string | undefined = undefined;

      // Upload evidence if provided
      if (evidenceBase64) {
        try {
          const uploadRes = await apiClient.uploadEvidence(evidenceBase64, evidenceFileName);
          finalEvidenceUrl = uploadRes.url;
        } catch (uploadErr) {
          console.warn('Upload fallback to direct storage URL:', uploadErr);
          finalEvidenceUrl = evidenceBase64;
        }
      }

      const res = await apiClient.lodgeGrievance({
        categoryId: selectedCategoryId,
        description: description.trim(),
        locationAddress: locationAddress.trim(),
        wardArea: wardArea.trim(),
        latitude,
        longitude,
        evidenceUrl: finalEvidenceUrl
      });

      setCreatedGrievance(res.grievance);
    } catch (err: any) {
      setError(err.message || 'Failed to lodge grievance. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const selectedCategoryObj = categories.find(c => c.id === selectedCategoryId);

  // Success Confirmation Screen
  if (createdGrievance) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-8 animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-center shadow-xs">
          <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider block mb-1">
            Grievance Registered Successfully
          </span>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">
            Tracking ID: <span className="font-mono text-blue-600">{createdGrievance.trackingId}</span>
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto mb-6">
            Your complaint has been logged into the live Supabase database with initial status <strong>SUBMITTED</strong>. 
            The central administrator has been notified to review and assign a field officer.
          </p>

          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-left max-w-md mx-auto mb-8 text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Category:</span>
              <span className="font-semibold text-slate-800">{createdGrievance.categoryName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Ward / Area:</span>
              <span className="font-semibold text-slate-800">{createdGrievance.wardArea}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Standard SLA Turnaround:</span>
              <span className="font-semibold text-slate-800">{selectedCategoryObj?.slaDays || 3} Days</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">SLA Due Date:</span>
              <span className="font-semibold text-blue-700">
                {new Date(createdGrievance.slaDueAt).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onSelectGrievance(createdGrievance.id)}
              className="w-full sm:w-auto px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              View Grievance Details
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('my-grievances')}
              className="w-full sm:w-auto px-5 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Go to My Grievances
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatedGrievance(null);
                setDescription('');
                setLocationAddress('');
                setWardArea('');
                setEvidencePreview(null);
                setEvidenceBase64(null);
              }}
              className="w-full sm:w-auto px-5 py-2.5 text-slate-600 hover:text-slate-900 text-xs font-medium cursor-pointer"
            >
              + Lodge Another
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Lodge a Civic Grievance
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Provide accurate details and photos to help municipal authorities inspect and resolve the issue quickly.
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-6">
        {/* Category Selection */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Grievance Category *
          </label>
          <select
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50"
            required
          >
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name} — SLA: {cat.slaDays} Days ({cat.departmentName || 'General Civic'})
              </option>
            ))}
          </select>
          {selectedCategoryObj && (
            <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              Standard resolution SLA: <strong>{selectedCategoryObj.slaDays} business days</strong>
            </p>
          )}
        </div>

        {/* Detailed Description */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Detailed Description of Grievance *
          </label>
          <textarea
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the issue clearly (e.g., Deep pothole causing vehicular traffic at the main corner of 4th cross, water pooling continuously since morning)..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50"
          />
          <span className="text-[11px] text-slate-400">Minimum 15 characters.</span>
        </div>

        {/* Location & Ward Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Street Address / Landmark *
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={locationAddress}
                onChange={(e) => setLocationAddress(e.target.value)}
                placeholder="e.g. Near Community Center, 5th Cross Road"
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50"
              />
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Ward / Locality Name *
            </label>
            <input
              type="text"
              required
              value={wardArea}
              onChange={(e) => setWardArea(e.target.value)}
              placeholder="e.g. Ward 14 - South Sector"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50"
            />
          </div>
        </div>

        {/* GPS Coordinates & Geolocation helper */}
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div>
              <span className="text-xs font-semibold text-slate-800 block">
                GPS Geolocation Coordinates (Optional but Recommended)
              </span>
              <span className="text-[11px] text-slate-500">
                Helps the field officer locate the exact physical site immediately.
              </span>
            </div>
            <button
              type="button"
              onClick={handleGetCurrentLocation}
              disabled={isGettingLocation}
              className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <Navigation className={`w-3.5 h-3.5 ${isGettingLocation ? 'animate-spin' : ''}`} />
              {isGettingLocation ? 'Detecting GPS...' : 'Use My Current Location'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                value={latitude !== undefined ? latitude : ''}
                onChange={(e) => setLatitude(e.target.value ? parseFloat(e.target.value) : undefined)}
                placeholder="e.g. 28.6139"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                value={longitude !== undefined ? longitude : ''}
                onChange={(e) => setLongitude(e.target.value ? parseFloat(e.target.value) : undefined)}
                placeholder="e.g. 77.2090"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              />
            </div>
          </div>

          {locationSuccess && (
            <p className="text-[11px] text-emerald-700 mt-2 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Accurate GPS coordinates successfully locked from browser.
            </p>
          )}
        </div>

        {/* Evidence Photo Upload */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Photographic Evidence (Image)
          </label>
          <p className="text-[11px] text-slate-500 mb-2">
            Attach a clear photo of the site to substantiate the complaint.
          </p>

          {evidencePreview ? (
            <div className="relative rounded-xl border border-slate-200 p-2 bg-slate-50 inline-block">
              <img
                src={evidencePreview}
                alt="Evidence preview"
                className="h-40 w-auto rounded-lg object-cover"
                referrerPolicy="no-referrer"
              />
              <button
                type="button"
                onClick={removeEvidence}
                className="absolute top-3 right-3 p-1.5 bg-rose-600 text-white rounded-full shadow-md hover:bg-rose-700 transition-colors cursor-pointer"
                title="Remove photo"
              >
                <X className="w-4 h-4" />
              </button>
              <span className="block text-[11px] text-slate-600 mt-1 font-mono truncate max-w-xs">
                {evidenceFileName}
              </span>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl bg-slate-50 hover:bg-blue-50/40 transition-colors cursor-pointer">
              <UploadCloud className="w-8 h-8 text-slate-400 mb-2" />
              <span className="text-xs font-semibold text-slate-700">
                Click to browse or drag & drop photo
              </span>
              <span className="text-[11px] text-slate-500 mt-0.5">
                PNG, JPG, or WebP (Max 5MB)
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          )}
        </div>

        {/* Submit Button */}
        <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="px-5 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm rounded-xl transition-all shadow-xs flex items-center gap-2 cursor-pointer"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Submitting Grievance...
              </>
            ) : (
              <>
                <PlusCircle className="w-4 h-4" />
                Register Grievance
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
