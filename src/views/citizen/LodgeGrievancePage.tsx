import React, { useState, useEffect } from 'react';
import { 
  PlusCircle, 
  MapPin, 
  UploadCloud, 
  CheckCircle2, 
  AlertCircle, 
  Navigation, 
  Clock, 
  X,
  ArrowRight,
  RefreshCw,
  ExternalLink,
  Crosshair,
  Building2,
  Sparkles,
  UserCheck
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';
import type { Category, Department, Grievance, AiAssignmentResult } from '../../types.ts';
import type { CitizenTab } from '../../components/layout/CitizenLayout.tsx';

interface LodgeGrievancePageProps {
  onNavigate: (tab: CitizenTab) => void;
  onSelectGrievance: (id: string) => void;
}

export const LodgeGrievancePage: React.FC<LodgeGrievancePageProps> = ({
  onNavigate,
  onSelectGrievance
}) => {
  const { t } = useLanguage();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [wardArea, setWardArea] = useState('');
  
  // GPS Automatic Detection State
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [locationAccuracy, setLocationAccuracy] = useState<number | null>(null);
  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [reverseGeocodingNotice, setReverseGeocodingNotice] = useState<string | null>(null);

  // Evidence upload
  const [evidencePreview, setEvidencePreview] = useState<string | null>(null);
  const [evidenceBase64, setEvidenceBase64] = useState<string | null>(null);
  const [evidenceFileName, setEvidenceFileName] = useState<string>('');
  const [fileError, setFileError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdGrievance, setCreatedGrievance] = useState<Grievance | null>(null);

  // AI-Assisted Complaint Assignment State
  const [aiPrediction, setAiPrediction] = useState<AiAssignmentResult | null>(null);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const handleAiAnalyze = async () => {
    if (!description.trim() || description.trim().length < 10) {
      setAiNotice('Please enter at least 10 characters in the description for AI analysis.');
      return;
    }
    setIsAiAnalyzing(true);
    setAiNotice(null);
    try {
      const pred = await apiClient.predictComplaintAssignment({
        description: description.trim(),
        locationAddress: locationAddress.trim(),
        wardArea: wardArea.trim(),
        departmentId: selectedDepartmentId,
        categoryId: selectedCategoryId
      });
      setAiPrediction(pred);
    } catch (err: any) {
      setAiNotice(err.message || 'AI analysis temporarily unavailable.');
    } finally {
      setIsAiAnalyzing(false);
    }
  };

  const applyAiPrediction = () => {
    if (!aiPrediction) return;
    if (aiPrediction.predictedDepartmentId) {
      setSelectedDepartmentId(aiPrediction.predictedDepartmentId);
    }
    if (aiPrediction.predictedCategoryId) {
      setSelectedCategoryId(aiPrediction.predictedCategoryId);
    }
  };

  useEffect(() => {
    Promise.all([
      apiClient.getPublicDepartments().catch(() => []),
      apiClient.getPublicCategories().catch(() => [])
    ]).then(([depts, cats]) => {
      setDepartments(depts);
      setCategories(cats);

      if (depts.length > 0) {
        const firstDept = depts[0];
        setSelectedDepartmentId(firstDept.id);
        const matchingCats = cats.filter(c => c.departmentId === firstDept.id);
        if (matchingCats.length > 0) {
          setSelectedCategoryId(matchingCats[0].id);
        } else if (cats.length > 0) {
          setSelectedCategoryId(cats[0].id);
        }
      } else if (cats.length > 0) {
        setSelectedCategoryId(cats[0].id);
      }
    }).catch(() => {});
  }, []);

  const handleDepartmentChange = (deptId: string) => {
    setSelectedDepartmentId(deptId);
    const available = categories.filter(c => c.departmentId === deptId);
    if (available.length > 0) {
      setSelectedCategoryId(available[0].id);
    } else {
      setSelectedCategoryId('');
    }
  };

  // Automatic GPS Coordinate Detection
  const handleDetectLocation = () => {
    setLocationError(null);
    setReverseGeocodingNotice(null);

    if (!navigator.geolocation) {
      setLocationError(t('geolocationNotSupported', 'Geolocation is not supported by your browser or current device.'));
      return;
    }

    setIsGettingLocation(true);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = parseFloat(position.coords.latitude.toFixed(6));
        const lng = parseFloat(position.coords.longitude.toFixed(6));
        const acc = position.coords.accuracy ? Math.round(position.coords.accuracy) : null;
        
        setLatitude(lat);
        setLongitude(lng);
        setLocationAccuracy(acc);
        setIsGettingLocation(false);

        // Attempt reverse geocoding to suggest address & ward/locality
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, {
            headers: { 'Accept': 'application/json' }
          });
          if (res.ok) {
            const data = await res.json();
            if (data && data.address) {
              const road = data.address.road || data.address.pedestrian || data.address.suburb || '';
              const area = data.address.neighbourhood || data.address.suburb || data.address.city_district || data.address.city || '';
              
              if (!locationAddress.trim() && (road || area)) {
                const parts = [road, data.address.house_number, area].filter(Boolean).join(', ');
                setLocationAddress(parts || data.display_name?.split(',').slice(0, 3).join(', ') || '');
              }
              if (!wardArea.trim() && area) {
                setWardArea(area);
              }
              setReverseGeocodingNotice('Street address and locality automatically suggested from detected GPS coordinates.');
            }
          }
        } catch {
          // Geocoding helper failed silently, coordinates are already successfully locked
        }
      },
      (err) => {
        setIsGettingLocation(false);
        if (err.code === 1) {
          // PERMISSION_DENIED
          setLocationError(t('locationPermissionDenied', 'Location permission was denied. Please allow location access in your browser or device settings.'));
        } else if (err.code === 2) {
          // POSITION_UNAVAILABLE
          setLocationError(t('gpsUnavailable', 'GPS signal is currently unavailable. Please verify your device location settings.'));
        } else if (err.code === 3) {
          // TIMEOUT
          setLocationError(t('gpsTimeout', 'GPS location request timed out. Please click retry to detect again.'));
        } else {
          setLocationError(err.message || t('unableToDetectGps', 'Unable to detect GPS coordinates.'));
        }
      },
      { timeout: 15000, enableHighAccuracy: true, maximumAge: 0 }
    );
  };

  const clearLocation = () => {
    setLatitude(undefined);
    setLongitude(undefined);
    setLocationAccuracy(null);
    setLocationError(null);
    setReverseGeocodingNotice(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFileError(t('invalidImageFile', 'Please select a valid image file (JPEG, PNG, WebP).'));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setFileError(t('fileSizeExceeded', 'File size exceeds 5MB limit.'));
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
    setFileError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedDepartmentId) {
      setError(t('selectDepartmentError', 'Please select a municipal department.'));
      return;
    }
    if (!selectedCategoryId) {
      setError(t('selectCategoryError', 'Please select a complaint category.'));
      return;
    }
    if (description.trim().length < 15) {
      setError(t('descriptionLengthError', 'Please provide a detailed description (minimum 15 characters).'));
      return;
    }
    if (!locationAddress.trim()) {
      setError(t('locationRequiredError', 'Please enter the street address or location details.'));
      return;
    }
    if (!wardArea.trim()) {
      setError(t('wardRequiredError', 'Please specify the Ward or Municipal Area.'));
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
        departmentId: selectedDepartmentId,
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
      setError(err.message || t('lodgeFailed', 'Failed to lodge grievance. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  };

  const selectedDepartmentObj = departments.find(d => d.id === selectedDepartmentId);
  const filteredCategories = selectedDepartmentId
    ? categories.filter(c => c.departmentId === selectedDepartmentId)
    : categories;
  const selectedCategoryObj = filteredCategories.find(c => c.id === selectedCategoryId) || categories.find(c => c.id === selectedCategoryId);

  // Success Confirmation Screen
  if (createdGrievance) {
    return (
      <div className="max-w-2xl mx-auto py-8">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-emerald-200 dark:border-emerald-800 shadow-sm p-6 sm:p-8 text-center transition-colors">
          <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-4 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t('grievanceRegisteredSuccess', 'Grievance Registered Successfully!')}
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-sm mt-1">
            {t('grievanceRegisteredDesc', 'Your grievance has been submitted to the municipal portal and dispatched to the concerned department.')}
          </p>

          <div className="my-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 inline-block text-left w-full max-w-md">
            <div className="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('trackingId', 'Tracking ID')}:</span>
              <span className="text-sm font-mono font-bold text-blue-700 dark:text-blue-400">{createdGrievance.trackingId}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('department', 'Department')}:</span>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">{createdGrievance.departmentName}</span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('category', 'Category')}:</span>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">{createdGrievance.categoryName}</span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('location', 'Location')}:</span>
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[200px]">{createdGrievance.wardArea}</span>
            </div>
            {createdGrievance.latitude && createdGrievance.longitude && (
              <div className="flex justify-between items-center pt-1 border-t border-slate-200 dark:border-slate-700">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('gpsCoordinates', 'GPS Coordinates')}:</span>
                <span className="text-xs font-mono text-slate-700 dark:text-slate-300">
                  {createdGrievance.latitude.toFixed(4)}, {createdGrievance.longitude.toFixed(4)}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onSelectGrievance(createdGrievance.id)}
              className="w-full sm:w-auto px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              {t('viewGrievanceDetails', 'View Grievance Details')}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatedGrievance(null);
                setDescription('');
                setLocationAddress('');
                setWardArea('');
                setLatitude(undefined);
                setLongitude(undefined);
                setLocationAccuracy(null);
                setEvidencePreview(null);
                setEvidenceBase64(null);
                setEvidenceFileName('');
              }}
              className="w-full sm:w-auto px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
            >
              {t('lodgeAnotherGrievance', 'Lodge Another Grievance')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-xs font-semibold mb-2">
          <PlusCircle className="w-3.5 h-3.5" />
          {t('civicComplaintRegistration', 'Civic Complaint Registration')}
        </div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t('lodgeGrievance', 'Lodge a New Grievance')}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          {t('lodgeSubtitle', 'Submit municipal issues with automatic GPS location and photographic proof for swift officer dispatch.')}
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs p-6 sm:p-8 space-y-6 transition-colors">
        {/* Department and Category Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t('department', 'Concerned Department')} *
            </label>
            <select
              value={selectedDepartmentId}
              onChange={(e) => handleDepartmentChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white"
              required
            >
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name} ({dept.code})
                </option>
              ))}
            </select>
            {selectedDepartmentObj && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {selectedDepartmentObj.description}
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t('grievanceCategory', 'Grievance Category')} *
            </label>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white"
              required
            >
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.slaDays} {t('daysSla', 'Days SLA')})
                </option>
              ))}
            </select>
            {selectedCategoryObj && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {selectedCategoryObj.description}
              </p>
            )}
          </div>
        </div>

        {/* Detailed Description */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {t('detailedDescription', 'Detailed Description of Grievance')} *
            </label>
            <button
              type="button"
              onClick={handleAiAnalyze}
              disabled={isAiAnalyzing || description.trim().length < 5}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              {isAiAnalyzing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>AI Analyzing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>✨ AI Auto-Detect Department & Officer</span>
                </>
              )}
            </button>
          </div>
          <textarea
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('describeIssuePlaceholder', 'Describe the issue clearly (e.g., Deep pothole causing vehicular traffic at the main corner of 4th cross, water pooling continuously since morning)...')}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          <div className="flex justify-between items-center mt-1">
            <span className="text-[11px] text-slate-400 dark:text-slate-500">{t('minimumChars', 'Minimum 15 characters.')}</span>
            {description.trim().length >= 10 && !aiPrediction && !isAiAnalyzing && (
              <button
                type="button"
                onClick={handleAiAnalyze}
                className="text-[11px] text-indigo-600 dark:text-indigo-400 underline font-medium cursor-pointer"
              >
                Click to predict department & category with AI
              </button>
            )}
          </div>
        </div>

        {/* AI-Assisted Complaint Assignment Analysis Card */}
        <div className="p-4 sm:p-5 rounded-xl bg-gradient-to-br from-indigo-50/90 to-blue-50/70 dark:from-indigo-950/40 dark:to-blue-950/30 border border-indigo-200/80 dark:border-indigo-800/80 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
                AI-Assisted Redressal & Assignment
              </span>
            </div>
            <button
              type="button"
              onClick={handleAiAnalyze}
              disabled={isAiAnalyzing || description.trim().length < 5}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 shadow-xs"
            >
              {isAiAnalyzing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Analyzing with AI...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Analyze Complaint with AI</span>
                </>
              )}
            </button>
          </div>

          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
            Our AI engine analyzes your complaint description to identify the responsible municipal department, redressed category, and recommended field officer.
          </p>

          {aiNotice && (
            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs">
              {aiNotice}
            </div>
          )}

          {aiPrediction && (
            <div className="bg-white/90 dark:bg-slate-900/80 rounded-xl p-3.5 border border-indigo-100 dark:border-indigo-900 text-xs space-y-2.5 animate-in fade-in duration-200">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg border border-slate-200/60 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">Predicted Department</span>
                  <span className="font-bold text-indigo-900 dark:text-indigo-300 text-xs">{aiPrediction.predictedDepartmentName}</span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg border border-slate-200/60 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">Predicted Category</span>
                  <span className="font-bold text-indigo-900 dark:text-indigo-300 text-xs">{aiPrediction.predictedCategoryName}</span>
                </div>
                <div className="bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg border border-slate-200/60 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">Recommended Officer</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 text-xs">{aiPrediction.recommendedOfficerName}</span>
                </div>
              </div>

              <div className="text-[11px] text-slate-600 dark:text-slate-300 italic bg-indigo-50/40 dark:bg-indigo-950/20 p-2 rounded-lg border border-indigo-100/60 dark:border-indigo-900/60">
                💡 <span className="font-medium">AI Reasoning:</span> {aiPrediction.reasoning}
              </div>

              {selectedDepartmentId === aiPrediction.predictedDepartmentId && selectedCategoryId === aiPrediction.predictedCategoryId ? (
                <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold text-xs pt-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Form matches AI recommended department and category.</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={applyAiPrediction}
                  className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Apply AI Department & Category to Form</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* GPS LOCATION SECTION - Automatic Coordinate Detection */}
        <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <Crosshair className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  {t('gpsLocationCapture', 'GPS Location Capture')}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {t('gpsLocationDesc', 'Automatically capture exact physical coordinates via your device\'s GPS for precise field inspection.')}
              </p>
            </div>

            {/* "Use Current Location" button */}
            {latitude === undefined ? (
              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={isGettingLocation}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs shrink-0"
              >
                {isGettingLocation ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>{t('detectingLocation', 'Detecting location...')}</span>
                  </>
                ) : (
                  <>
                    <Navigation className="w-4 h-4" />
                    <span>{t('useCurrentLocation', 'Use Current Location')}</span>
                  </>
                )}
              </button>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={isGettingLocation}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isGettingLocation ? 'animate-spin' : ''}`} />
                  <span>{t('redetect', 'Re-detect')}</span>
                </button>
                <button
                  type="button"
                  onClick={clearLocation}
                  className="px-2.5 py-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                >
                  {t('clear', 'Clear')}
                </button>
              </div>
            )}
          </div>

          {/* Loading state indicator */}
          {isGettingLocation && (
            <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-xs flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin shrink-0" />
              <span>{t('acquiringGPS', 'Acquiring GPS satellite fix and device coordinates...')}</span>
            </div>
          )}

          {/* Error message with retry */}
          {locationError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{locationError}</span>
              </div>
              <button
                type="button"
                onClick={handleDetectLocation}
                className="text-xs font-semibold text-rose-700 dark:text-rose-400 hover:text-rose-900 dark:hover:text-rose-300 underline shrink-0 cursor-pointer"
              >
                {t('retry', 'Retry')}
              </button>
            </div>
          )}

          {/* Success state display */}
          {latitude !== undefined && longitude !== undefined && (
            <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  {t('gpsCoordinatesLocked', 'GPS Coordinates Locked')}
                </span>
                {locationAccuracy !== null && (
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    {t('accurateTo', 'Accurate to')} ±{locationAccuracy}m
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono pt-1">
                <div className="bg-white dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
                  <span className="text-slate-500 dark:text-slate-400 font-sans mr-1.5">{t('latitude', 'Latitude')}:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{latitude.toFixed(6)}</span>
                </div>
                <div className="bg-white dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
                  <span className="text-slate-500 dark:text-slate-400 font-sans mr-1.5">{t('longitude', 'Longitude')}:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{longitude.toFixed(6)}</span>
                </div>
                <a
                  href={`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-700 dark:text-blue-400 hover:underline font-sans text-xs flex items-center gap-1 py-1"
                >
                  <span>{t('previewOnMap', 'Preview on Map')}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>

              {reverseGeocodingNotice && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 pt-1">
                  ✓ {reverseGeocodingNotice}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Location & Ward Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t('streetAddress', 'Street Address / Landmark')} *
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={locationAddress}
                onChange={(e) => setLocationAddress(e.target.value)}
                placeholder={t('addressPlaceholder', 'e.g. Near Community Center, 5th Cross Road')}
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
              />
              <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t('wardArea', 'Ward / Locality Name')} *
            </label>
            <input
              type="text"
              required
              value={wardArea}
              onChange={(e) => setWardArea(e.target.value)}
              placeholder={t('wardPlaceholder', 'e.g. Ward 14 - South Sector')}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50 dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
          </div>
        </div>

        {/* Evidence Photo Upload */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            {t('photographicEvidence', 'Photographic Evidence (Image)')}
          </label>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-2">
            {t('photoEvidenceDesc', 'Attach a clear photo of the site to substantiate the complaint.')}
          </p>

          {fileError && (
            <div className="mb-2 p-2 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs">
              {fileError}
            </div>
          )}

          {evidencePreview ? (
            <div className="relative rounded-xl border border-slate-200 dark:border-slate-700 p-2 bg-slate-50 dark:bg-slate-900/60 inline-block">
              <img
                src={evidencePreview}
                alt={t('evidencePreview', 'Evidence preview')}
                className="h-40 w-auto rounded-lg object-cover"
                referrerPolicy="no-referrer"
              />
              <button
                type="button"
                onClick={removeEvidence}
                className="absolute top-3 right-3 p-1.5 bg-rose-600 text-white rounded-full shadow-md hover:bg-rose-700 transition-colors cursor-pointer"
                title={t('removePhoto', 'Remove photo')}
              >
                <X className="w-4 h-4" />
              </button>
              <span className="block text-[11px] text-slate-600 dark:text-slate-400 mt-1 font-mono truncate max-w-xs">
                {evidenceFileName}
              </span>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-400 rounded-xl bg-slate-50 dark:bg-slate-900/40 hover:bg-blue-50/40 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              <UploadCloud className="w-8 h-8 text-slate-400 mb-2" />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {t('clickToBrowseOrDrag', 'Click to browse or drag & drop photo')}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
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
        <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="px-5 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
          >
            {t('cancel', 'Cancel')}
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm rounded-xl transition-all shadow-xs flex items-center gap-2 cursor-pointer"
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                {t('submittingGrievance', 'Submitting Grievance...')}
              </>
            ) : (
              <>
                <PlusCircle className="w-4 h-4" />
                {t('registerGrievance', 'Register Grievance')}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
