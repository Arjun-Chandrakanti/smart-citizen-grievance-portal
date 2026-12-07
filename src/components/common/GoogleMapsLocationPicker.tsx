// Source: Google Maps Platform Code Assist
import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  Pin,
  useMap,
  useMapsLibrary
} from '@vis.gl/react-google-maps';
import {
  MapPin,
  Crosshair,
  Search,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  X,
  Navigation,
  Sparkles
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.tsx';

export interface LocationData {
  latitude?: number;
  longitude?: number;
  locationAddress: string;
  wardArea: string;
}

interface GoogleMapsLocationPickerProps {
  initialLatitude?: number;
  initialLongitude?: number;
  initialAddress?: string;
  initialWardArea?: string;
  onLocationChange: (data: LocationData) => void;
  onClearLocation: () => void;
}

// Default center fallback (Delhi/India civic centroid coordinates)
const DEFAULT_CENTER = { lat: 28.6139, lng: 77.2090 };

/**
 * Inner Map Component rendered inside APIProvider
 */
const InteractiveMapInner: React.FC<{
  latitude?: number;
  longitude?: number;
  locationAddress: string;
  wardArea: string;
  onLocationChange: (data: LocationData) => void;
  onClearLocation: () => void;
}> = ({
  latitude,
  longitude,
  locationAddress,
  wardArea,
  onLocationChange,
  onClearLocation
}) => {
  const { t } = useLanguage();
  const map = useMap();
  const geocodingLib = useMapsLibrary('geocoding');
  const placesLib = useMapsLibrary('places');

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [sessionToken, setSessionToken] = useState<google.maps.places.AutocompleteSessionToken | null>(null);

  const [isGettingLocation, setIsGettingLocation] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);

  // Initialize or reset AutocompleteSessionToken
  useEffect(() => {
    if (placesLib && !sessionToken) {
      try {
        setSessionToken(new placesLib.AutocompleteSessionToken());
      } catch {
        // Fallback gracefully if constructor differs
      }
    }
  }, [placesLib, sessionToken]);

  // Center map on marker if coordinates are set
  useEffect(() => {
    if (map && latitude !== undefined && longitude !== undefined) {
      map.panTo({ lat: latitude, lng: longitude });
    }
  }, [map, latitude, longitude]);

  // Fallback reverse geocoding via OpenStreetMap Nominatim
  const fallbackReverseGeocode = useCallback(async (lat: number, lng: number) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, {
        headers: { 'Accept': 'application/json' }
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.address) {
          const road = data.address.road || data.address.pedestrian || data.address.suburb || '';
          const area = data.address.neighbourhood || data.address.suburb || data.address.city_district || data.address.city || '';
          const addr = [road, data.address.house_number, area].filter(Boolean).join(', ') || data.display_name?.split(',').slice(0, 3).join(', ');
          onLocationChange({
            latitude: Number(lat.toFixed(6)),
            longitude: Number(lng.toFixed(6)),
            locationAddress: addr || locationAddress,
            wardArea: area || wardArea
          });
        }
      }
    } catch {
      // Non-blocking fallback
    }
  }, [locationAddress, wardArea, onLocationChange]);

  // Reverse Geocode helper
  const performReverseGeocode = useCallback((lat: number, lng: number) => {
    if (geocodingLib) {
      try {
        const geocoder = new geocodingLib.Geocoder();
        geocoder.geocode({ location: { lat, lng } }, (results, status) => {
          if (status === 'OK' && results && results.length > 0) {
            const topResult = results[0];
            const formatted = topResult.formatted_address;

            // Attempt to locate neighborhood / sublocality / municipal district for ward/locality
            let suggestedArea = '';
            for (const comp of topResult.address_components) {
              if (
                comp.types.includes('sublocality_level_1') ||
                comp.types.includes('sublocality') ||
                comp.types.includes('neighborhood') ||
                comp.types.includes('administrative_area_level_3')
              ) {
                suggestedArea = comp.long_name;
                break;
              }
            }

            onLocationChange({
              latitude: Number(lat.toFixed(6)),
              longitude: Number(lng.toFixed(6)),
              locationAddress: formatted || locationAddress,
              wardArea: suggestedArea || wardArea
            });
            return;
          }
          fallbackReverseGeocode(lat, lng);
        });
        return;
      } catch (err) {
        console.warn('[Google Maps] Reverse geocoding warning:', err);
      }
    }
    fallbackReverseGeocode(lat, lng);
  }, [geocodingLib, locationAddress, wardArea, onLocationChange, fallbackReverseGeocode]);

  // Map Click Handler: select/reposition marker
  const handleMapClick = useCallback((e: any) => {
    setGeoError(null);
    let clickLat: number | undefined;
    let clickLng: number | undefined;

    if (e.detail?.latLng) {
      clickLat = typeof e.detail.latLng.lat === 'function' ? e.detail.latLng.lat() : e.detail.latLng.lat;
      clickLng = typeof e.detail.latLng.lng === 'function' ? e.detail.latLng.lng() : e.detail.latLng.lng;
    } else if (e.latLng) {
      clickLat = typeof e.latLng.lat === 'function' ? e.latLng.lat() : e.latLng.lat;
      clickLng = typeof e.latLng.lng === 'function' ? e.latLng.lng() : e.latLng.lng;
    }

    if (clickLat !== undefined && clickLng !== undefined) {
      const lat = Number(clickLat.toFixed(6));
      const lng = Number(clickLng.toFixed(6));
      onLocationChange({
        latitude: lat,
        longitude: lng,
        locationAddress: locationAddress || `Location near ${lat}, ${lng}`,
        wardArea
      });
      performReverseGeocode(lat, lng);
    }
  }, [locationAddress, wardArea, onLocationChange, performReverseGeocode]);

  // Marker Drag End Handler
  const handleMarkerDragEnd = useCallback((e: any) => {
    let dragLat: number | undefined;
    let dragLng: number | undefined;

    if (e.latLng) {
      dragLat = typeof e.latLng.lat === 'function' ? e.latLng.lat() : e.latLng.lat;
      dragLng = typeof e.latLng.lng === 'function' ? e.latLng.lng() : e.latLng.lng;
    }

    if (dragLat !== undefined && dragLng !== undefined) {
      const lat = Number(dragLat.toFixed(6));
      const lng = Number(dragLng.toFixed(6));
      onLocationChange({
        latitude: lat,
        longitude: lng,
        locationAddress,
        wardArea
      });
      performReverseGeocode(lat, lng);
    }
  }, [locationAddress, wardArea, onLocationChange, performReverseGeocode]);

  // Use Current Device Location (Browser Geolocation API)
  const handleUseCurrentLocation = useCallback(() => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError(t('geolocationNotSupported', 'Geolocation is not supported by your current browser or device.'));
      return;
    }

    setIsGettingLocation(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsGettingLocation(false);
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        const acc = position.coords.accuracy ? Math.round(position.coords.accuracy) : null;
        setAccuracy(acc);

        onLocationChange({
          latitude: lat,
          longitude: lng,
          locationAddress,
          wardArea
        });

        if (map) {
          map.panTo({ lat, lng });
          map.setZoom(16);
        }

        performReverseGeocode(lat, lng);
      },
      (err) => {
        setIsGettingLocation(false);
        if (err.code === 1) {
          // PERMISSION_DENIED
          setGeoError(t('locationPermissionDenied', 'Location permission was denied. Please allow location access in your browser or device settings.'));
        } else if (err.code === 2) {
          // POSITION_UNAVAILABLE
          setGeoError(t('gpsUnavailable', 'Location signal unavailable. Please ensure GPS is enabled or click on the map.'));
        } else if (err.code === 3) {
          // TIMEOUT
          setGeoError(t('gpsTimeout', 'Location request timed out. Please try again or search for your address.'));
        } else {
          setGeoError(err.message || t('unableToDetectGps', 'Unable to detect GPS coordinates.'));
        }
      },
      { timeout: 15000, enableHighAccuracy: true, maximumAge: 0 }
    );
  }, [map, t, locationAddress, wardArea, onLocationChange, performReverseGeocode]);

  // Autocomplete search input change
  const handleSearchInputChange = async (value: string) => {
    setSearchQuery(value);
    setSearchError(null);

    if (!value.trim() || value.trim().length < 2) {
      setSuggestions([]);
      return;
    }

    if (!placesLib?.AutocompleteSuggestion) {
      // Places API (New) not available, allow standard manual address input
      return;
    }

    setIsSearching(true);
    try {
      const request: google.maps.places.AutocompleteRequest = {
        input: value,
        sessionToken: sessionToken || undefined
      };

      const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
      setSuggestions(res.suggestions || []);
    } catch (err: any) {
      console.warn('[Places API] Autocomplete suggestion warning:', err?.message || err);
      setSuggestions([]);
    } finally {
      setIsSearching(false);
    }
  };

  // Select place from suggestions
  const handleSelectSuggestion = async (suggestion: google.maps.places.AutocompleteSuggestion) => {
    if (!suggestion.placePrediction) return;

    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'viewport', 'addressComponents']
      });

      if (place.location) {
        const lat = Number(place.location.lat().toFixed(6));
        const lng = Number(place.location.lng().toFixed(6));
        const formatted = place.formattedAddress || suggestion.placePrediction.text.text;

        let detectedWard = '';
        if (place.addressComponents) {
          for (const comp of place.addressComponents) {
            if (
              comp.types.includes('sublocality_level_1') ||
              comp.types.includes('sublocality') ||
              comp.types.includes('neighborhood')
            ) {
              detectedWard = comp.longText || '';
              break;
            }
          }
        }

        onLocationChange({
          latitude: lat,
          longitude: lng,
          locationAddress: formatted,
          wardArea: detectedWard || wardArea
        });

        if (map) {
          if (place.viewport) {
            map.fitBounds(place.viewport);
          } else {
            map.panTo({ lat, lng });
            map.setZoom(16);
          }
        }
      }

      setSearchQuery('');
      setSuggestions([]);

      // Reset session token for next search session
      if (placesLib) {
        setSessionToken(new placesLib.AutocompleteSessionToken());
      }
    } catch (err: any) {
      console.warn('[Places API] Detail fetch warning:', err?.message || err);
      setSearchError('Could not retrieve full details for this location. You can select it directly on the map.');
    }
  };

  const centerPos = latitude !== undefined && longitude !== undefined
    ? { lat: latitude, lng: longitude }
    : DEFAULT_CENTER;

  return (
    <div className="space-y-3">
      {/* Search Bar & Current Location Button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchInputChange(e.target.value)}
            placeholder={t('searchPlacesPlaceholder', 'Search street, landmark, facility, or municipal area...')}
            className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
          {isSearching && (
            <RefreshCw className="w-3.5 h-3.5 text-blue-500 absolute right-2.5 top-2.5 animate-spin" />
          )}
          {searchQuery && !isSearching && (
            <button
              type="button"
              onClick={() => { setSearchQuery(''); setSuggestions([]); }}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Places Autocomplete Suggestions Dropdown */}
          {suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-lg overflow-hidden max-h-56 overflow-y-auto">
              {suggestions.map((sug, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectSuggestion(sug)}
                  className="w-full px-3 py-2 text-left text-xs text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/80 border-b border-slate-100 dark:border-slate-700/60 last:border-b-0 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="truncate">{sug.placePrediction?.text.text}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Use Current Location Button */}
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={isGettingLocation}
          className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-2xs cursor-pointer shrink-0"
        >
          {isGettingLocation ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>{t('locating', 'Locating...')}</span>
            </>
          ) : (
            <>
              <Navigation className="w-3.5 h-3.5" />
              <span>{t('useCurrentLocation', 'Use Current Location')}</span>
            </>
          )}
        </button>
      </div>

      {/* Geolocation / Search Error Feedback */}
      {geoError && (
        <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span className="flex-1">{geoError}</span>
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            className="underline font-semibold hover:text-rose-950 dark:hover:text-rose-200 shrink-0 cursor-pointer"
          >
            {t('retry', 'Retry')}
          </button>
        </div>
      )}

      {searchError && (
        <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{searchError}</span>
        </div>
      )}

      {/* Interactive Google Map Container */}
      <div className="relative w-full h-72 sm:h-80 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 shadow-2xs">
        <Map
          defaultCenter={DEFAULT_CENTER}
          defaultZoom={latitude !== undefined ? 16 : 14}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          onClick={handleMapClick}
          gestureHandling="greedy"
          disableDefaultUI={false}
          className="w-full h-full"
        >
          {latitude !== undefined && longitude !== undefined && (
            <AdvancedMarker
              position={{ lat: latitude, lng: longitude }}
              draggable={true}
              onDragEnd={handleMarkerDragEnd}
              title="Complaint Location (Drag to adjust)"
            >
              <Pin
                background="#dc2626"
                glyphColor="#ffffff"
                borderColor="#991b1b"
                scale={1.15}
              />
            </AdvancedMarker>
          )}
        </Map>

        {/* Helper overlay instructions */}
        <div className="absolute top-2 left-2 pointer-events-none bg-white/90 dark:bg-slate-900/90 backdrop-blur-xs px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[10px] font-medium text-slate-700 dark:text-slate-300 shadow-2xs">
          📍 {latitude !== undefined ? t('dragPinOrClickMap', 'Drag pin or click map to adjust exact spot') : t('clickMapToSelect', 'Click on map to mark complaint location')}
        </div>
      </div>

      {/* Selected Location Details Card */}
      {latitude !== undefined && longitude !== undefined && (
        <div className="p-3.5 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 space-y-2 animate-in fade-in duration-150">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {t('locationSelected', 'Location Selected & Verified')}
            </span>
            {accuracy !== null && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                ±{accuracy}m GPS accuracy
              </span>
            )}
            <button
              type="button"
              onClick={onClearLocation}
              className="text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
            >
              {t('clearLocation', 'Clear Location')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono pt-0.5">
            <div className="bg-white/80 dark:bg-slate-800/80 px-2.5 py-1.5 rounded-lg border border-emerald-200/80 dark:border-emerald-800/80">
              <span className="text-slate-500 dark:text-slate-400 font-sans mr-1">{t('latitude', 'Latitude')}:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">{latitude.toFixed(6)}</span>
            </div>
            <div className="bg-white/80 dark:bg-slate-800/80 px-2.5 py-1.5 rounded-lg border border-emerald-200/80 dark:border-emerald-800/80">
              <span className="text-slate-500 dark:text-slate-400 font-sans mr-1">{t('longitude', 'Longitude')}:</span>
              <span className="font-bold text-slate-800 dark:text-slate-200">{longitude.toFixed(6)}</span>
            </div>
          </div>

          {locationAddress && (
            <div className="text-[11px] text-slate-700 dark:text-slate-300 pt-0.5 flex items-start gap-1">
              <span className="font-semibold text-slate-500 dark:text-slate-400 font-sans shrink-0">Address:</span>
              <span className="truncate">{locationAddress}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/**
 * Root Google Maps Location Picker with Safe Fallback
 */
export const GoogleMapsLocationPicker: React.FC<GoogleMapsLocationPickerProps> = ({
  initialLatitude,
  initialLongitude,
  initialAddress = '',
  initialWardArea = '',
  onLocationChange,
  onClearLocation
}) => {
  const { t } = useLanguage();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

  const [isGettingManualGps, setIsGettingManualGps] = useState(false);
  const [manualGpsError, setManualGpsError] = useState<string | null>(null);

  // Manual GPS Fallback when Google Maps API key is unavailable
  const handleManualGpsDetect = () => {
    setManualGpsError(null);
    if (!navigator.geolocation) {
      setManualGpsError(t('geolocationNotSupported', 'Geolocation is not supported by your device.'));
      return;
    }

    setIsGettingManualGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setIsGettingManualGps(false);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));

        onLocationChange({
          latitude: lat,
          longitude: lng,
          locationAddress: initialAddress || `Coordinates: ${lat}, ${lng}`,
          wardArea: initialWardArea
        });

        // OpenStreetMap Nominatim reverse geocode fallback
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, {
            headers: { 'Accept': 'application/json' }
          });
          if (res.ok) {
            const data = await res.json();
            if (data?.address) {
              const road = data.address.road || data.address.pedestrian || data.address.suburb || '';
              const area = data.address.neighbourhood || data.address.suburb || data.address.city_district || '';
              onLocationChange({
                latitude: lat,
                longitude: lng,
                locationAddress: road || data.display_name?.split(',').slice(0, 3).join(', ') || initialAddress,
                wardArea: area || initialWardArea
              });
            }
          }
        } catch {
          // Silent fallback
        }
      },
      (err) => {
        setIsGettingManualGps(false);
        setManualGpsError(err.message || 'Unable to retrieve location coordinates.');
      },
      { timeout: 15000, enableHighAccuracy: true }
    );
  };

  // If no Google Maps API key is configured, render the robust manual GPS fallback
  if (!apiKey) {
    return (
      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5">
              <Crosshair className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                {t('locationCapture', 'Location Capture')}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {t('locationCaptureDesc', 'Capture coordinates via GPS or enter street address below.')}
            </p>
          </div>

          <button
            type="button"
            onClick={handleManualGpsDetect}
            disabled={isGettingManualGps}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-2xs shrink-0"
          >
            {isGettingManualGps ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>{t('detectingLocation', 'Detecting location...')}</span>
              </>
            ) : (
              <>
                <Navigation className="w-3.5 h-3.5" />
                <span>{t('useCurrentLocation', 'Use Current Location')}</span>
              </>
            )}
          </button>
        </div>

        {manualGpsError && (
          <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs">
            {manualGpsError}
          </div>
        )}

        {initialLatitude !== undefined && initialLongitude !== undefined && (
          <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
            <span className="font-mono">
              Lat: {initialLatitude.toFixed(6)}, Lng: {initialLongitude.toFixed(6)}
            </span>
            <button
              type="button"
              onClick={onClearLocation}
              className="text-[11px] text-rose-600 hover:underline cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}
      </div>
    );
  }

  // Google Maps API Provider integration
  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3.5">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              {t('interactiveLocationPicker', 'Interactive Location Picker')}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            {t('mapLocationDesc', 'Search an address, click anywhere on the map, or use current location to position the pin.')}
          </p>
        </div>
      </div>

      <APIProvider
        apiKey={apiKey}
        libraries={['marker', 'places', 'geocoding']}
      >
        <InteractiveMapInner
          latitude={initialLatitude}
          longitude={initialLongitude}
          locationAddress={initialAddress}
          wardArea={initialWardArea}
          onLocationChange={onLocationChange}
          onClearLocation={onClearLocation}
        />
      </APIProvider>
    </div>
  );
};
