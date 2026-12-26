import React, { useState, useEffect } from 'react';
import { 
  PlusCircle, 
  MapPin, 
  UploadCloud, 
  CheckCircle2, 
  AlertCircle, 
  AlertTriangle,
  Navigation, 
  Clock, 
  X,
  ArrowRight,
  RefreshCw,
  ExternalLink,
  Crosshair,
  Building2,
  Sparkles,
  Search,
  ShieldCheck
} from 'lucide-react';
import { apiClient } from '../../api/client.ts';
import { useLanguage } from '../../context/LanguageContext.tsx';
import type { Category, Department, Grievance, DuplicateGrievanceInfo, PublicGrievanceTrackResult } from '../../types.ts';
import type { CitizenTab } from '../../components/layout/CitizenLayout.tsx';
import { GoogleMapsLocationPicker } from '../../components/common/GoogleMapsLocationPicker.tsx';
import { StatusBadge, SlaBadge } from '../../components/common/StatusBadge.tsx';
import { validateComplaintDescription } from '../../utils/complaintValidator.ts';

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
  const [classifiedDescription, setClassifiedDescription] = useState('');
  const [showDeptCategory, setShowDeptCategory] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectionMessage, setDetectionMessage] = useState<string | null>(null);
  const [detectionError, setDetectionError] = useState<string | null>(null);
  const [hasUserManuallyConfirmedDeptCat, setHasUserManuallyConfirmedDeptCat] = useState(false);

  const [locationAddress, setLocationAddress] = useState('');
  const [wardArea, setWardArea] = useState('');
  const [latitude, setLatitude] = useState<number | undefined>(undefined);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);

  // Evidence upload
  const [evidencePreview, setEvidencePreview] = useState<string | null>(null);
  const [evidenceBase64, setEvidenceBase64] = useState<string | null>(null);
  const [evidenceFileName, setEvidenceFileName] = useState<string>('');
  const [fileError, setFileError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdGrievance, setCreatedGrievance] = useState<Grievance | null>(null);

  // Duplicate Grievance Detection States
  const [duplicateWarning, setDuplicateWarning] = useState<DuplicateGrievanceInfo | null>(null);
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);
  const [trackedGrievance, setTrackedGrievance] = useState<PublicGrievanceTrackResult | null>(null);
  const [isLoadingTracking, setIsLoadingTracking] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [showTrackingModal, setShowTrackingModal] = useState(false);

  useEffect(() => {
    Promise.all([
      apiClient.getPublicDepartments().catch(() => []),
      apiClient.getPublicCategories().catch(() => [])
    ]).then(([depts, cats]) => {
      setDepartments(depts);
      setCategories(cats);
    }).catch(() => {});
  }, []);

  // Proactive duplicate detection when citizen enters description and location
  useEffect(() => {
    if (description.trim().length < 15 || (!wardArea.trim() && latitude === undefined)) {
      return;
    }

    const timer = setTimeout(async () => {
      try {
        const dupRes = await apiClient.checkDuplicateGrievance({
          description: description.trim(),
          departmentId: selectedDepartmentId || undefined,
          categoryId: selectedCategoryId || undefined,
          locationAddress: locationAddress.trim(),
          wardArea: wardArea.trim(),
          latitude,
          longitude
        });
        if (dupRes.hasDuplicate && dupRes.duplicate) {
          setDuplicateWarning(dupRes.duplicate);
        }
      } catch {
        // Silent check
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [description, wardArea, locationAddress, latitude, longitude, selectedDepartmentId, selectedCategoryId]);

  const handleDepartmentChange = (deptId: string) => {
    setSelectedDepartmentId(deptId);
    setSelectedCategoryId('');
    setHasUserManuallyConfirmedDeptCat(true);
    setDetectionMessage(null);
    setDuplicateWarning(null);
  };

  const handleCategoryChange = (catId: string) => {
    setSelectedCategoryId(catId);
    setHasUserManuallyConfirmedDeptCat(true);
    setDuplicateWarning(null);
  };

  // Explicit Detection of Department & Category
  const handleDetectDepartmentCategory = async () => {
    const trimmed = description.trim();
    if (!trimmed || isDetecting) return;

    // 1. Frontend input-quality validation before sending to backend/classifier
    const validation = validateComplaintDescription(trimmed);
    if (!validation.isValid) {
      alert('Your complaint is invalid');
      setDetectionError('Your complaint is invalid');
      return;
    }

    if (trimmed.length < 15) {
      setError(t('descriptionLengthError', 'Please provide a detailed description (minimum 15 characters).'));
      return;
    }

    setIsDetecting(true);
    setDetectionError(null);
    setDetectionMessage(null);
    setError(null);

    try {
      const res = await apiClient.classifyGrievance(trimmed);
      setClassifiedDescription(trimmed);
      setHasUserManuallyConfirmedDeptCat(false);
      setShowDeptCategory(true);

      if (res.success && res.departmentId && res.categoryId) {
        setSelectedDepartmentId(res.departmentId);
        setSelectedCategoryId(res.categoryId);
        setDetectionMessage(t('deptCategoryIdentified', 'Department and category identified. Please review and confirm before submitting.'));
      } else if (res.success && res.departmentId) {
        // Department identified with certainty, but category requires manual selection
        setSelectedDepartmentId(res.departmentId);
        setSelectedCategoryId('');
        setDetectionMessage(res.message || t('deptIdentifiedSelectCat', `Department identified as ${res.departmentName || 'concerned department'}. Please select the specific category below.`));
      } else {
        setDetectionError(res.error || t('classificationUncertain', 'Could not identify department with certainty. Please select manually from the options below.'));
      }
    } catch (err: any) {
      if (err.isInvalid || err.message === 'Your complaint is invalid' || err.error === 'Your complaint is invalid') {
        alert('Your complaint is invalid');
        setDetectionError('Your complaint is invalid');
      } else {
        setClassifiedDescription(trimmed);
        setShowDeptCategory(true);
        setDetectionError(err.message || t('detectionFailed', 'Department identification service temporarily unavailable. Please select manually below.'));
      }
    } finally {
      setIsDetecting(false);
    }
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

  const handleSubmit = async (e: React.FormEvent, forceSubmit = false) => {
    e.preventDefault();
    setError(null);

    if (description.trim().length < 15) {
      setError(t('descriptionLengthError', 'Please provide a detailed description (minimum 15 characters).'));
      return;
    }
    if (!showDeptCategory) {
      setError(t('detectDeptFirst', 'Please click "Detect Department & Category" to identify the concerned department before submitting.'));
      return;
    }
    if (!selectedDepartmentId) {
      setError(t('selectDepartmentError', 'Please select a valid department.'));
      return;
    }
    if (!selectedCategoryId) {
      setError(t('selectCategoryError', 'Please select a valid grievance category.'));
      return;
    }
    const catObj = categories.find(c => c.id === selectedCategoryId);
    if (catObj && catObj.departmentId !== selectedDepartmentId) {
      setError(t('categoryMismatch', 'The selected category does not belong to the chosen department.'));
      return;
    }
    if (showDeptCategory && description.trim() !== classifiedDescription.trim() && !hasUserManuallyConfirmedDeptCat) {
      setError(t('reDetectOrConfirm', 'The description was modified after department detection. Please click "Detect Department & Category" again or confirm your selection before submitting.'));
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

    // Step 1: Pre-submission duplicate check (unless user clicked "Submit Anyway")
    if (!forceSubmit && !duplicateWarning) {
      setIsCheckingDuplicate(true);
      try {
        const dupRes = await apiClient.checkDuplicateGrievance({
          description: description.trim(),
          departmentId: selectedDepartmentId,
          categoryId: selectedCategoryId,
          locationAddress: locationAddress.trim(),
          wardArea: wardArea.trim(),
          latitude,
          longitude
        });

        if (dupRes.hasDuplicate && dupRes.duplicate) {
          setDuplicateWarning(dupRes.duplicate);
          setIsCheckingDuplicate(false);
          return;
        }
      } catch (dupErr) {
        console.warn('Duplicate pre-check warning:', dupErr);
      } finally {
        setIsCheckingDuplicate(false);
      }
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
        evidenceUrl: finalEvidenceUrl,
        bypassDuplicateCheck: forceSubmit
      });

      setDuplicateWarning(null);
      setCreatedGrievance(res.grievance);
    } catch (err: any) {
      if (err.isDuplicate && err.duplicate) {
        setDuplicateWarning(err.duplicate);
      } else {
        setError(err.message || t('lodgeFailed', 'Failed to lodge grievance. Please try again.'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleTrackExisting = async (trackingId: string) => {
    setIsLoadingTracking(true);
    setTrackingError(null);
    setShowTrackingModal(true);
    try {
      const data = await apiClient.trackPublicGrievance(trackingId);
      setTrackedGrievance(data);
    } catch (err: any) {
      setTrackingError(err.message || 'Failed to load tracking details.');
    } finally {
      setIsLoadingTracking(false);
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
        <div className="bg-white dark:bg-slate-800 rounded-lg border border-civic-200 dark:border-emerald-800 p-6 sm:p-8 text-center transition-colors">
          <div className="w-14 h-14 rounded-lg bg-civic-50 dark:bg-emerald-950/60 text-civic-700 dark:text-emerald-400 flex items-center justify-center mx-auto mb-4 border border-civic-200 dark:border-emerald-800">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-bold text-navy-950 dark:text-white tracking-tight">
            {t('grievanceSubmittedSuccess', 'Your grievance has been submitted successfully.')}
          </h2>
          <p className="text-slate-600 dark:text-slate-300 text-sm mt-1">
            {t('grievanceRegisteredDesc', 'Your grievance has been submitted to the municipal portal and dispatched to the concerned department.')}
          </p>

          <div className="my-6 p-4 rounded-md bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 inline-block text-left w-full max-w-md">
            <div className="flex justify-between items-center py-1.5 border-b border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('trackingId', 'Tracking ID')}:</span>
              <span className="text-sm font-mono font-bold text-navy-900 dark:text-sky-300 tabular-nums">{createdGrievance.trackingId}</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('department', 'Department')}:</span>
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-200">{createdGrievance.departmentName}</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-slate-200 dark:border-slate-700">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('category', 'Category')}:</span>
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-200">{createdGrievance.categoryName}</span>
            </div>
            <div className="flex justify-between items-center py-1.5">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('location', 'Location')}:</span>
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-200 truncate max-w-[200px]">{createdGrievance.wardArea}</span>
            </div>
            {createdGrievance.latitude && createdGrievance.longitude && (
              <div className="flex justify-between items-center pt-1.5 border-t border-slate-200 dark:border-slate-700">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{t('gpsCoordinates', 'GPS Coordinates')}:</span>
                <span className="text-xs font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                  {createdGrievance.latitude.toFixed(4)}, {createdGrievance.longitude.toFixed(4)}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onSelectGrievance(createdGrievance.id)}
              className="w-full sm:w-auto px-5 py-2.5 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white rounded-md text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              {t('viewGrievanceDetails', 'View Grievance Details')}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCreatedGrievance(null);
                setDescription('');
                setClassifiedDescription('');
                setShowDeptCategory(false);
                setSelectedDepartmentId('');
                setSelectedCategoryId('');
                setDetectionMessage(null);
                setDetectionError(null);
                setHasUserManuallyConfirmedDeptCat(false);
                setLocationAddress('');
                setWardArea('');
                setLatitude(undefined);
                setLongitude(undefined);
                setEvidencePreview(null);
                setEvidenceBase64(null);
                setEvidenceFileName('');
                setError(null);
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
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-navy-50 dark:bg-navy-900/70 border border-navy-200 dark:border-navy-700 text-navy-900 dark:text-sky-200 text-xs font-medium mb-2">
          <PlusCircle className="w-3.5 h-3.5" />
          {t('civicComplaintRegistration', 'Civic Complaint Registration')}
        </div>
        <h1 className="text-2xl font-bold text-navy-950 dark:text-white tracking-tight">
          {t('lodgeGrievance', 'Lodge a New Grievance')}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
          {t('lodgeSubtitle', 'Submit municipal issues with automatic GPS location and photographic proof for swift officer dispatch.')}
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-6 sm:p-8 space-y-6 transition-colors">
        {/* A. Grievance Description * (FIRST) */}
        <div>
          <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
            Grievance Description *
          </label>
          <textarea
            rows={4}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the issue, landmark, and details of the problem..."
            className="w-full px-3.5 py-2.5 rounded-md border border-slate-300 dark:border-slate-600 text-sm focus:outline-none focus:ring-2 focus:ring-navy-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500"
          />
          <div className="flex justify-between items-center mt-1">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {t('minimumChars', 'Minimum 15 characters.')}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {description.trim().length} / 15 chars
            </span>
          </div>

          {showDeptCategory && description.trim() !== classifiedDescription.trim() && !hasUserManuallyConfirmedDeptCat && (
            <div className="mt-2 p-2.5 rounded-md bg-saffron-50 dark:bg-amber-950/60 border border-saffron-200 dark:border-amber-800 text-saffron-700 dark:text-amber-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-saffron-600 shrink-0" />
              <span>Description modified since detection. Please click "Detect Department & Category" again or confirm your selection below.</span>
            </div>
          )}
        </div>

        {/* B. Detect Department & Category button */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDetectDepartmentCategory}
              disabled={description.trim().length < 15 || isDetecting}
              className="px-4 py-2.5 bg-navy-800 hover:bg-navy-900 dark:bg-navy-700 dark:hover:bg-navy-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-md text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              {isDetecting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Detecting Department & Category...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Detect Department & Category</span>
                </>
              )}
            </button>
            {description.trim().length < 15 && (
              <span className="text-[11px] text-slate-400 dark:text-slate-500 italic">
                (Enter at least 15 characters in the description above to enable detection)
              </span>
            )}
          </div>

          {/* Simple nontechnical identification notice */}
          {detectionMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in duration-150">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Department and category identified. Please review and confirm before submitting.</span>
            </div>
          )}

          {/* Friendly failure / uncertainty notice */}
          {detectionError && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2 animate-in fade-in duration-150">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{detectionError}</span>
            </div>
          )}
        </div>

        {/* C. Department and Category fields (Hidden initially, revealed after detection or upon failure for manual selection) */}
        {showDeptCategory && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4.5 rounded-2xl bg-slate-50/70 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700 animate-in fade-in duration-200">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Department *
              </label>
              <select
                value={selectedDepartmentId}
                onChange={(e) => handleDepartmentChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-white cursor-pointer"
                required
              >
                <option value="">-- Select Department --</option>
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
                Grievance Category *
              </label>
              <select
                value={selectedCategoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                disabled={!selectedDepartmentId}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-white cursor-pointer disabled:opacity-50"
                required
              >
                <option value="">-- Select Category --</option>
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
        )}

        {/* Interactive Google Maps Location Picker */}
        <GoogleMapsLocationPicker
          initialLatitude={latitude}
          initialLongitude={longitude}
          initialAddress={locationAddress}
          initialWardArea={wardArea}
          onLocationChange={(loc) => {
            if (loc.latitude !== undefined) setLatitude(loc.latitude);
            if (loc.longitude !== undefined) setLongitude(loc.longitude);
            if (loc.locationAddress) setLocationAddress(loc.locationAddress);
            if (loc.wardArea) setWardArea(loc.wardArea);
          }}
          onClearLocation={() => {
            setLatitude(undefined);
            setLongitude(undefined);
          }}
        />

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

        {/* Duplicate Grievance Warning Card */}
        {duplicateWarning && (
          <div className="p-5 rounded-lg bg-saffron-50 dark:bg-amber-950/40 border border-saffron-200 dark:border-amber-700/80 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-md bg-saffron-100 dark:bg-amber-900/60 text-saffron-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5 border border-saffron-200 dark:border-amber-800">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="flex-1 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                    A similar complaint has already been submitted from your area.
                  </h3>
                  <p className="text-xs text-amber-900/90 dark:text-amber-300/90 mt-1 leading-relaxed">
                    An unresolved civic complaint of the same category has already been reported from this vicinity and is actively under process. You may track its progress or submit an additional report if this is a distinct issue.
                  </p>
                </div>

                {/* Existing Grievance Summary - Strict Privacy: No citizen name, phone, email, or private street address */}
                <div className="p-3.5 rounded-md bg-white dark:bg-slate-900 border border-saffron-200 dark:border-amber-800/80 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Existing Grievance ID:</span>
                    <span className="font-mono font-bold text-sm text-navy-900 dark:text-sky-300 tabular-nums">
                      {duplicateWarning.trackingId}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Current Status:</span>
                    <StatusBadge status={duplicateWarning.currentStatus} size="sm" />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Submission Date:</span>
                    <span className="text-slate-700 dark:text-slate-300 font-medium tabular-nums">
                      {new Date(duplicateWarning.submissionDate).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400 font-medium">Department & Category:</span>
                    <span className="text-slate-800 dark:text-slate-200 font-medium">
                      {duplicateWarning.departmentName} · {duplicateWarning.categoryName} ({duplicateWarning.wardArea})
                    </span>
                  </div>
                </div>

                {/* Action Options: "Track Existing Complaint" and "Submit Anyway" */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleTrackExisting(duplicateWarning.trackingId)}
                    className="px-4 py-2 bg-navy-900 hover:bg-navy-800 text-white rounded-md text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <Search className="w-4 h-4" />
                    Track Existing Complaint
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleSubmit(e, true)}
                    disabled={isLoading}
                    className="px-4 py-2 bg-saffron-600 hover:bg-saffron-700 text-white rounded-md text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                    Submit Anyway
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Submit Button */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="px-4 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
          >
            {t('cancel', 'Cancel')}
          </button>
          <button
            type="submit"
            disabled={isLoading || isCheckingDuplicate}
            className="px-6 py-2.5 bg-navy-900 hover:bg-navy-800 dark:bg-navy-700 dark:hover:bg-navy-600 text-white font-semibold text-xs sm:text-sm rounded-md transition-colors flex items-center gap-2 cursor-pointer"
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                {t('submittingGrievance', 'Submitting Grievance...')}
              </>
            ) : isCheckingDuplicate ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Checking records...</span>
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

      {/* Public Grievance Tracking Modal (Opens upon clicking "Track Existing Complaint") */}
      {showTrackingModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-lg max-w-2xl w-full border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-navy-800 dark:text-sky-300" />
                <h3 className="font-bold text-navy-950 dark:text-white text-base">
                  Public Grievance Tracker
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTrackingModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              {isLoadingTracking ? (
                <div className="py-12 flex flex-col items-center justify-center gap-3">
                  <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                  <span className="text-xs text-slate-500">Retrieving official tracking timeline...</span>
                </div>
              ) : trackingError ? (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 text-rose-800 dark:text-rose-300 text-xs">
                  {trackingError}
                </div>
              ) : trackedGrievance ? (
                <div className="space-y-4 text-xs">
                  {/* Header info */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Tracking Identifier
                      </span>
                      <span className="font-mono font-bold text-lg text-slate-900 dark:text-white">
                        {trackedGrievance.trackingId}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={trackedGrievance.currentStatus} size="md" />
                      <SlaBadge slaStatus={trackedGrievance.slaStatus} dueAt={trackedGrievance.slaDueAt} />
                    </div>
                  </div>

                  {/* Department / Category / Ward */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-lg border border-slate-100 dark:border-slate-700">
                      <span className="text-slate-400 block mb-0.5">Category</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{trackedGrievance.categoryName}</span>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-lg border border-slate-100 dark:border-slate-700">
                      <span className="text-slate-400 block mb-0.5">Department</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{trackedGrievance.departmentName}</span>
                    </div>
                    <div className="p-3 bg-slate-50 dark:bg-slate-900/60 rounded-lg border border-slate-100 dark:border-slate-700">
                      <span className="text-slate-400 block mb-0.5">Ward / Locality</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{trackedGrievance.wardArea}</span>
                    </div>
                  </div>

                  {/* Milestone timeline */}
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                      Official Redressal Progress
                    </h4>
                    <div className="space-y-3">
                      {trackedGrievance.statusHistory.map((item, idx) => (
                        <div key={idx} className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-900/60 rounded-lg border border-slate-100 dark:border-slate-700">
                          <div className="w-2 h-2 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 dark:text-white">{item.status}</span>
                              <span className="text-slate-400 text-[11px]">{new Date(item.date).toLocaleString()}</span>
                            </div>
                            {item.remarks && (
                              <p className="text-slate-600 dark:text-slate-300 mt-1">{item.remarks}</p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[11px] text-blue-700 dark:text-blue-300">
                    Civic Privacy Protection: The original citizen's personal name, phone number, email address, and private residential numbers are strictly redacted on public records.
                  </div>
                </div>
              ) : null}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowTrackingModal(false);
                  onNavigate('track');
                }}
                className="px-4 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Full Tracker View
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowTrackingModal(false)}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    setShowTrackingModal(false);
                    handleSubmit(e, true);
                  }}
                  disabled={isLoading}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  Submit Anyway
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
