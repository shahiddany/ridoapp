'use client';

import React, { useRef, useState } from 'react';
import { Camera, Upload, Trash2, Star, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { RoleThemeTone, getRoleTheme } from '@/lib/roleTheme';

export const VEHICLE_PHOTO_MAX_BYTES = 3 * 1024 * 1024; // Strict 3 MB
export const VEHICLE_PHOTO_SIZE_ERROR =
  'Image size is large — max 3MB image for upload is allowed.';
export const VEHICLE_PHOTO_ACCEPT =
  'image/jpeg,image/jpg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif,image/bmp,image/tiff,.jpg,.jpeg,.png,.webp,.gif,.avif,.heic,.heif,.bmp,.tif,.tiff,application/pdf,.pdf';

const BLOCKED_EXTENSIONS = /\.(svg|svgz|html|htm|js|mjs|cjs|php|exe|bat|cmd|sh|msi|apk|jar|zip|rar|7z|doc|docx|xls|xlsx|ppt|pptx)$/i;
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp|gif|avif|heic|heif|bmp|tiff?|pdf)$/i;

export interface VehiclePhotoGalleryUploaderProps {
  images: string[];
  onChange: (nextImages: string[]) => void;
  themeTone?: RoleThemeTone;
  label?: string;
  helperText?: string;
  minPhotos?: number;
  maxPhotos?: number;
  folder?: 'rido/vehicles' | 'safarpk/vehicles' | 'rido/profiles';
  onUploadingChange?: (isUploading: boolean) => void;
  compact?: boolean;
}

export function VehiclePhotoGalleryUploader({
  images,
  onChange,
  themeTone = 'emerald',
  label = 'Vehicle Pictures (1 to 5 Mandatory)',
  helperText = 'Upload 1 to 5 clear pictures (max 3MB per file). Supports all photo formats including iPhone HEIC/HEIF & PDF (auto-displayed as image).',
  minPhotos = 1,
  maxPhotos = 5,
  folder = 'rido/vehicles',
  onUploadingChange,
  compact = false,
}: VehiclePhotoGalleryUploaderProps) {
  const theme = getRoleTheme(themeTone);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingSlots, setUploadingSlots] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Keep latest images in a ref so parallel multi-file uploads append cleanly without race conditions
  const latestImagesRef = useRef<string[]>(images);
  latestImagesRef.current = images;

  const updateUploadingCount = (delta: number) => {
    setUploadingSlots((prev) => {
      const next = Math.max(0, prev + delta);
      onUploadingChange?.(next > 0);
      return next;
    });
  };

  const validateSelectedFile = (file: File): string | null => {
    if (!file || file.size <= 0) {
      return 'Selected file is empty.';
    }
    if (file.size > VEHICLE_PHOTO_MAX_BYTES) {
      return VEHICLE_PHOTO_SIZE_ERROR;
    }
    const mime = (file.type || '').toLowerCase().trim();
    const name = (file.name || '').toLowerCase().trim();

    if (
      mime === 'image/svg+xml' ||
      mime === 'text/html' ||
      mime.includes('javascript') ||
      BLOCKED_EXTENSIONS.test(name)
    ) {
      return 'Unsafe file format blocked. Only authentic photos (including iPhone HEIC) or PDF are allowed.';
    }

    const isAllowedMime =
      mime.startsWith('image/') ||
      mime === 'application/pdf' ||
      mime === '' ||
      mime === 'application/octet-stream';

    if (!isAllowedMime || (name && !ALLOWED_EXTENSIONS.test(name) && !mime.startsWith('image/') && mime !== 'application/pdf')) {
      return 'Unsupported file format. Please upload an image (JPG, PNG, WebP, iPhone HEIC, AVIF, GIF, BMP, TIFF) or PDF.';
    }

    return null;
  };

  const uploadSingleFile = async (file: File): Promise<{ ok: true; url: string } | { ok: false; error: string }> => {
    const preErr = validateSelectedFile(file);
    if (preErr) {
      return { ok: false, error: preErr };
    }

    try {
      const fd = new FormData();
      fd.append('file', file, file.name || 'vehicle_photo.jpg');
      fd.append('folder', folder);

      const res = await fetch('/api/upload', {
        method: 'POST',
        credentials: 'include',
        body: fd,
      });

      const data = await res.json().catch(() => null);
      const uploadedUrl = data?.secureUrl || data?.url;

      if (res.status === 413) {
        return { ok: false, error: VEHICLE_PHOTO_SIZE_ERROR };
      }

      if (!res.ok || typeof uploadedUrl !== 'string' || !uploadedUrl) {
        return {
          ok: false,
          error: data?.error || 'Picture upload failed. Please try another image under 3MB.',
        };
      }

      return { ok: true, url: uploadedUrl };
    } catch {
      return {
        ok: false,
        error: 'Network issue while uploading picture. Please check your internet connection and retry.',
      };
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);

    const currentCount = latestImagesRef.current.length;
    const remainingSlots = maxPhotos - currentCount;

    if (remainingSlots <= 0) {
      setErrorMsg(`Maximum ${maxPhotos} pictures allowed per listing.`);
      return;
    }

    const incomingFiles = Array.from(fileList);
    let truncatedNotice: string | null = null;
    if (incomingFiles.length > remainingSlots) {
      truncatedNotice = `Maximum ${maxPhotos} pictures allowed — uploading the first ${remainingSlots} file${remainingSlots > 1 ? 's' : ''}.`;
    }

    const filesToProcess = incomingFiles.slice(0, remainingSlots);
    const errors: string[] = [];

    for (const file of filesToProcess) {
      const preCheck = validateSelectedFile(file);
      if (preCheck) {
        errors.push(preCheck);
        continue;
      }

      updateUploadingCount(1);
      const result = await uploadSingleFile(file);
      updateUploadingCount(-1);

      if (!result.ok) {
        errors.push(result.error);
      } else if (latestImagesRef.current.length < maxPhotos) {
        const next = [...latestImagesRef.current, result.url];
        latestImagesRef.current = next;
        onChange(next);
      }
    }

    if (errors.length > 0) {
      // Prioritize showing the exact 3MB message if any file triggered it
      const sizeErr = errors.find((e) => e.includes('max 3MB'));
      setErrorMsg(sizeErr || errors[0]);
    } else if (truncatedNotice) {
      setErrorMsg(truncatedNotice);
    }
  };

  const handleRemoveAt = (idx: number) => {
    setErrorMsg(null);
    const next = latestImagesRef.current.filter((_, i) => i !== idx);
    latestImagesRef.current = next;
    onChange(next);
  };

  const handleSetCover = (idx: number) => {
    if (idx <= 0 || idx >= latestImagesRef.current.length) return;
    const chosen = latestImagesRef.current[idx];
    const rest = latestImagesRef.current.filter((_, i) => i !== idx);
    const next = [chosen, ...rest];
    latestImagesRef.current = next;
    onChange(next);
  };

  const slotLabels = [
    '1. Main Cover *',
    '2. Front / Side',
    '3. Interior / Seats',
    '4. Rear / Trunk',
    '5. Extra Angle',
  ];

  const isSatisfied = images.length >= minPhotos && images.length <= maxPhotos;

  return (
    <div className={`rounded-2xl border p-3.5 sm:p-4 transition-colors ${theme.softBorder} ${theme.softBg}`}>
      <div className="flex flex-wrap items-start justify-between gap-2 mb-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`inline-flex items-center justify-center w-7 h-7 rounded-lg ${theme.iconBox}`}>
              <Camera className="w-4 h-4" />
            </span>
            <span className="text-xs sm:text-sm font-extrabold text-slate-900">
              {label}
            </span>
          </div>
          {helperText && (
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
              {helperText}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
              isSatisfied
                ? theme.badgePill
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {isSatisfied ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5" />
            )}
            {images.length} / {maxPhotos} Photos
          </span>
        </div>
      </div>

      {/* 5-Slot Mobile-App-Ready Grid */}
      <div
        className={`grid gap-2.5 ${
          compact
            ? 'grid-cols-3 sm:grid-cols-5'
            : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'
        }`}
      >
        {Array.from({ length: maxPhotos }).map((_, idx) => {
          const imgUrl = images[idx];
          const isNextUploadSlot = idx === images.length;
          const isSlotUploading = isNextUploadSlot && uploadingSlots > 0;

          if (imgUrl) {
            return (
              <div
                key={`photo-slot-${idx}`}
                className={`relative group aspect-[4/3] rounded-xl overflow-hidden border-2 bg-white shadow-sm ${
                  idx === 0 ? `${theme.selectedCard}` : 'border-slate-200'
                }`}
              >
                <img
                  src={imgUrl}
                  alt={`Vehicle photo ${idx + 1}`}
                  className="w-full h-full object-cover"
                />

                {/* Top Badge (#1 Cover or Make Cover) */}
                {idx === 0 ? (
                  <span
                    className={`absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-extrabold shadow-sm ${theme.solidLogoBox}`}
                  >
                    <Star className="w-2.5 h-2.5 fill-current" /> Cover
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSetCover(idx)}
                    className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-slate-900/75 hover:bg-slate-900 text-white text-[9px] font-bold backdrop-blur-sm transition-colors"
                    title="Set as main cover photo"
                  >
                    Set Cover
                  </button>
                )}

                {/* Delete Button (Always accessible on mobile & desktop) */}
                <button
                  type="button"
                  onClick={() => handleRemoveAt(idx)}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-center shadow-md transition-transform active:scale-95"
                  aria-label={`Remove photo ${idx + 1}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                <span className="absolute bottom-1 right-1.5 px-1.5 py-0.5 rounded bg-slate-900/70 text-white text-[9px] font-bold">
                  #{idx + 1}
                </span>
              </div>
            );
          }

          return (
            <button
              key={`empty-slot-${idx}`}
              type="button"
              disabled={uploadingSlots > 0}
              onClick={() => fileInputRef.current?.click()}
              className={`aspect-[4/3] rounded-xl border-2 border-dashed bg-white/90 flex flex-col items-center justify-center p-2 text-center transition-all ${
                idx === 0 && images.length === 0
                  ? `${theme.softBorder} ${theme.hoverBorder} ring-1 ring-amber-300/60`
                  : `border-slate-200 ${theme.hoverBorder}`
              } disabled:opacity-60`}
            >
              {isSlotUploading ? (
                <>
                  <Loader2 className={`w-5 h-5 animate-spin mb-1 ${theme.btnText}`} />
                  <span className="text-[10px] font-bold text-slate-700">
                    Uploading...
                  </span>
                </>
              ) : (
                <>
                  <Upload className={`w-4 h-4 mb-1 ${idx === 0 ? theme.btnText : 'text-slate-400'}`} />
                  <span className="text-[10px] font-bold text-slate-700 leading-tight line-clamp-1">
                    {slotLabels[idx] || `Photo ${idx + 1}`}
                  </span>
                  <span className="text-[9px] text-slate-400 mt-0.5">
                    Max 3MB
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Hidden File Picker supporting multi-select, iPhone HEIC/HEIF, all raster images & PDF */}
      <input suppressHydrationWarning
        ref={fileInputRef}
        type="file"
        multiple
        accept={VEHICLE_PHOTO_ACCEPT}
        className="hidden"
        onChange={(e) => {
          handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Action Row & Inline Error Alert Right Next to Upload Control */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-semibold text-slate-500">
          Allowed: All image formats (JPG, PNG, WebP, iPhone HEIC, AVIF, GIF) &amp; PDF · Max 3MB each · Up to {maxPhotos} photos
        </span>
        {images.length < maxPhotos && (
          <button
            type="button"
            disabled={uploadingSlots > 0}
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold text-white shadow-sm transition-all disabled:opacity-60 ${theme.btnBg}`}
          >
            {uploadingSlots > 0 ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                {images.length === 0 ? 'Select Vehicle Photos' : `Add More (${maxPhotos - images.length} left)`}
              </>
            )}
          </button>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-2.5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}

