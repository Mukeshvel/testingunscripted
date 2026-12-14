import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  HelpCircle,
  PhoneCall,
  ScanBarcode,
  Upload,
  X,
} from 'lucide-react';
import { identifyPackageWithServer } from '../services/prescriptionService';
import { speakText } from '../services/speechService';
import type { Medication, SpeechLanguage, SpeechSpeed } from '../types/dosebridge';
import { PackagePhoto, TactileSymbolBadge } from './PillVisual';

interface CameraPackageScannerModalProps {
  open: boolean;
  approvedMedications: Medication[];
  language: SpeechLanguage;
  speechSpeed: SpeechSpeed;
  zeroTextMode?: boolean;
  onClose: () => void;
  onEscalateUnknown: (reason: string) => void;
  onMatchedMedication: (med: Medication) => void;
}

export const CameraPackageScannerModal: React.FC<CameraPackageScannerModalProps> = ({
  open,
  approvedMedications,
  language,
  speechSpeed,
  zeroTextMode = false,
  onClose,
  onEscalateUnknown,
  onMatchedMedication,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraError, setCameraError] = useState<string>('');
  const [cameraActive, setCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [barcodeResult, setBarcodeResult] = useState<string>('');
  const [barcodeSupported, setBarcodeSupported] = useState<boolean>(false);
  const [identifying, setIdentifying] = useState(false);
  const [candidateMatch, setCandidateMatch] = useState<{
    matchedMed?: Medication;
    candidateName: string;
    confidence: string;
    visualCues: string;
    ocrText?: string;
    requiresHumanAssistance: boolean;
    sourceLabel: string;
  } | null>(null);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }
    setBarcodeSupported('BarcodeDetector' in window);
    startCamera();

    return () => {
      stopCamera();
    };
  }, [open]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is unavailable in this browser. Upload or select a package photo below.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraError(
        'Camera permission was denied or no camera was found. Use photo upload or reference matching below.'
      );
      setCameraActive(false);
    }
  };

  const detectBarcodeFromCanvas = async (canvas: HTMLCanvasElement): Promise<string> => {
    try {
      const Detector = (
        window as unknown as {
          BarcodeDetector?: new (opts?: { formats: string[] }) => {
            detect: (img: HTMLCanvasElement) => Promise<Array<{ rawValue?: string }>>;
          };
        }
      ).BarcodeDetector;
      if (!Detector) return '';
      const detector = new Detector({
        formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'upc_a'],
      });
      const codes = await detector.detect(canvas);
      return codes[0]?.rawValue ?? '';
    } catch {
      return '';
    }
  };

  const evaluateCapturedImage = async (dataUrl: string, detectedBarcode: string) => {
    setCapturedImage(dataUrl);
    setBarcodeResult(detectedBarcode);
    setCandidateMatch(null);
    setApiError('');

    // 1. Check barcode against approved medicines first
    if (detectedBarcode) {
      const byBarcode = approvedMedications.find(
        (m) => m.barcodeValue && m.barcodeValue === detectedBarcode
      );
      if (byBarcode) {
        setCandidateMatch({
          matchedMed: byBarcode,
          candidateName: `${byBarcode.name} ${byBarcode.strength}`,
          confidence: 'Barcode match (Candidate)',
          visualCues: byBarcode.tactileNote || 'Matched approved barcode.',
          requiresHumanAssistance: false,
          sourceLabel: 'Native BarcodeDetector',
        });
        speakText(
          language === 'ta'
            ? `இது ${byBarcode.name} பெட்டியாக இருக்கலாம். உங்கள் கையில் உள்ள அடையாளத்துடன் ஒப்பிட்டு உறுதிப்படுத்தவும்.`
            : `Candidate match found: ${byBarcode.name}. Please confirm it matches your tactile mark.`,
          speechSpeed,
          undefined,
          language
        );
        return;
      }
    }

    // 2. Call server-side Gemini candidate identification
    setIdentifying(true);
    try {
      const result = await identifyPackageWithServer({
        imageDataUrl: dataUrl,
        barcodeText: detectedBarcode,
        approvedMedicineNames: approvedMedications.map((m) => `${m.name} ${m.strength}`),
      });

      const matched = approvedMedications.find((m) =>
        result.candidateName.toLowerCase().includes(m.name.toLowerCase())
      );

      setCandidateMatch({
        matchedMed: matched,
        candidateName: result.candidateName || 'Unknown Package',
        confidence: result.confidence,
        visualCues: result.visualCues,
        ocrText: result.ocrText,
        requiresHumanAssistance: result.requiresHumanAssistance || !matched,
        sourceLabel: 'Gemini Vision OCR & Candidate Match',
      });

      speakText(
        matched && !result.requiresHumanAssistance
          ? language === 'ta'
            ? `இது ${matched.name} பெட்டியாக இருக்கலாம். தயவுசெய்து உறுதிப்படுத்தவும்.`
            : `Candidate match: ${matched.name}. Please confirm visually or by touch.`
          : language === 'ta'
          ? 'இந்த மருந்துப் பெட்டி தெளிவாக இல்லை. உதவி மையத்தைத் தொடர்பு கொள்ளவும்.'
          : 'This package could not be safely identified. Please request human assistance.',
        speechSpeed,
        undefined,
        language
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to identify package.';
      setApiError(msg);
      speakText(
        language === 'ta'
          ? 'மருந்துப் பெட்டியை அடையாளம் காண முடியவில்லை. கீழே உள்ள படங்களில் ஒன்றைத் தேர்ந்தெடுக்கவும் அல்லது உதவி கேட்கவும்.'
          : 'Automatic package scan is unavailable right now. Choose a confirmed package photo or ask for human help.',
        speechSpeed,
        undefined,
        language
      );
    } finally {
      setIdentifying(false);
    }
  };

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const code = await detectBarcodeFromCanvas(canvas);
    await evaluateCapturedImage(dataUrl, code);
  };

  const handleFileUpload = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        await evaluateCapturedImage(reader.result, '');
      }
    };
    reader.readAsDataURL(file);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Scan or verify medicine package"
    >
      <div className="w-full max-w-2xl bg-[var(--surface-card)] text-[var(--ink-primary)] border-2 border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ScanBarcode className="w-7 h-7 text-[var(--accent-primary)]" aria-hidden="true" />
            {!zeroTextMode && (
              <h2 className="font-display text-xl font-bold">
                Physical Medicine Identification
              </h2>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close medicine scanner"
            className="min-h-[48px] min-w-[48px] rounded-2xl border border-[var(--border-hairline)] flex items-center justify-center hover:bg-[var(--surface-subtle)]"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Live Camera or Captured Preview */}
        <div className="rounded-2xl overflow-hidden bg-slate-900 border border-[var(--border-hairline)] relative min-h-[220px] flex items-center justify-center">
          {capturedImage ? (
            <img
              src={capturedImage}
              alt="Captured medicine package"
              referrerPolicy="no-referrer"
              className="w-full max-h-64 object-contain bg-black"
            />
          ) : cameraActive ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full max-h-64 object-cover"
            />
          ) : (
            <div className="p-6 text-center text-white space-y-3">
              <Camera className="w-12 h-12 mx-auto opacity-80" aria-hidden="true" />
              {!zeroTextMode && (
                <p className="text-sm text-slate-200 max-w-md">
                  {cameraError || 'Camera preview inactive. Upload a package photo or tap a reference bottle below.'}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Scanner Action Buttons */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <button
            type="button"
            disabled={!cameraActive || identifying}
            onClick={handleCaptureFrame}
            aria-label="Capture photo from camera to identify medicine"
            className="min-h-[56px] px-4 py-2 rounded-2xl bg-[var(--accent-primary)] disabled:opacity-40 text-white font-bold inline-flex items-center justify-center gap-2"
          >
            <Camera className="w-6 h-6 shrink-0" aria-hidden="true" />
            {!zeroTextMode && <span>Capture & Scan</span>}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileUpload(f);
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Upload medicine package photograph"
            className="min-h-[56px] px-4 py-2 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] font-semibold inline-flex items-center justify-center gap-2"
          >
            <Upload className="w-6 h-6 shrink-0" aria-hidden="true" />
            {!zeroTextMode && <span>Upload Photo</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              onEscalateUnknown('Patient could not verify medicine package with camera scanner.');
              onClose();
            }}
            aria-label="Request human assistance for unknown package"
            className="col-span-2 sm:col-span-1 min-h-[56px] px-4 py-2 rounded-2xl bg-amber-700 text-white font-bold inline-flex items-center justify-center gap-2"
          >
            <PhoneCall className="w-6 h-6 shrink-0" aria-hidden="true" />
            {!zeroTextMode && <span>Ask Human</span>}
          </button>
        </div>

        {!zeroTextMode && (
          <div className="text-xs text-[var(--ink-muted)] flex flex-wrap gap-2">
            <span>
              BarcodeDetector: {barcodeSupported ? 'Supported in browser' : 'Not supported in this browser'}
            </span>
            {barcodeResult && (
              <span className="font-mono-tabular">· Detected code: {barcodeResult}</span>
            )}
          </div>
        )}

        {identifying && (
          <div className="p-4 rounded-2xl bg-[var(--accent-soft)] text-center font-semibold">
            {zeroTextMode ? '···' : 'Checking candidate package appearance…'}
          </div>
        )}

        {apiError && !zeroTextMode && (
          <div className="p-4 rounded-2xl bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] text-sm text-[var(--status-warn-ink)] flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{apiError}</span>
          </div>
        )}

        {candidateMatch && (
          <div className="p-4 rounded-2xl border-2 border-[var(--accent-primary)] bg-[var(--accent-soft)] space-y-3">
            {!zeroTextMode && (
              <div>
                <div className="text-xs font-bold text-[var(--accent-primary)]">
                  Candidate Identification Only (Not Clinical Verification) · {candidateMatch.sourceLabel}
                </div>
                <div className="font-display text-lg font-bold mt-0.5">
                  {candidateMatch.candidateName}
                </div>
                <p className="text-sm text-[var(--ink-secondary)] mt-1">
                  {candidateMatch.visualCues}
                </p>
                {candidateMatch.ocrText && (
                  <p className="text-xs font-mono-tabular text-[var(--ink-muted)] mt-1.5 bg-[var(--surface-canvas)] px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)]">
                    OCR: {candidateMatch.ocrText}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {candidateMatch.matchedMed && !candidateMatch.requiresHumanAssistance ? (
                <button
                  type="button"
                  onClick={() => {
                    onMatchedMedication(candidateMatch.matchedMed!);
                    onClose();
                  }}
                  aria-label={`Confirm matched package ${candidateMatch.matchedMed.name}`}
                  className="flex-1 min-h-[56px] px-4 py-2 rounded-2xl bg-emerald-700 text-white font-bold inline-flex items-center justify-center gap-2"
                >
                  <Check className="w-6 h-6" aria-hidden="true" />
                  {!zeroTextMode && <span>Confirm This Match</span>}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onEscalateUnknown(
                      `Ambiguous or unknown package scanned (${candidateMatch.candidateName}).`
                    );
                    onClose();
                  }}
                  aria-label="Unknown package requires human assistance"
                  className="flex-1 min-h-[56px] px-4 py-2 rounded-2xl bg-amber-700 text-white font-bold inline-flex items-center justify-center gap-2"
                >
                  <HelpCircle className="w-6 h-6" aria-hidden="true" />
                  {!zeroTextMode && <span>Escalate Unknown Package</span>}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Quick Confirmed Reference Packages (Tap visual photo to confirm) */}
        <div className="space-y-2.5">
          {!zeroTextMode && (
            <div className="text-sm font-semibold text-[var(--ink-secondary)]">
              Confirmed Patient Medicine References (Tap to verify)
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {approvedMedications.map((med) => (
              <button
                key={med.id}
                type="button"
                onClick={() => {
                  onMatchedMedication(med);
                  onClose();
                }}
                aria-label={`Select confirmed package for ${med.name}`}
                className="p-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:border-[var(--accent-primary)] flex flex-col items-center gap-2 transition-colors"
              >
                <PackagePhoto
                  src={med.packageImageUrl}
                  alt={med.name}
                  shape={med.shape}
                  color={med.color}
                  className="w-full h-24 object-cover rounded-xl"
                  fallbackSize="lg"
                />
                <div className="flex items-center gap-2">
                  <TactileSymbolBadge symbol={med.tactileSymbol} size="sm" />
                  {!zeroTextMode && (
                    <span className="text-xs font-bold truncate max-w-[100px]">
                      {med.name}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
