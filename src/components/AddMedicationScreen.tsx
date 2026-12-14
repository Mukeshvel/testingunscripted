import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  FileImage,
  Maximize2,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import {
  buildSamplePrescriptionDataUrl,
  MEAL_META,
  PILL_COLOR_META,
  PILL_SHAPE_META,
  SLOT_META,
} from '../data/demoData';
import { speakText } from '../services/speechService';
import type {
  AccessibilityPreferences,
  MealContext,
  Medication,
  PillColor,
  PillShape,
  TimeSlot,
} from '../types/dosebridge';
import { DoseQuantityVisual, MealContextVisual } from './PillVisual';

interface AddMedicationScreenProps {
  editingMedication: Medication | null;
  preferences: AccessibilityPreferences;
  onSaveMedication: (med: Medication, isEdit: boolean) => void;
  onCancel: () => void;
}

const ALL_SHAPES: PillShape[] = ['round', 'oval', 'capsule', 'diamond'];
const ALL_COLORS: PillColor[] = ['white', 'blue', 'coral', 'amber', 'mint', 'lavender'];
const ALL_SLOTS: TimeSlot[] = ['morning', 'midday', 'evening', 'bedtime'];
const ALL_MEALS: MealContext[] = ['with_food', 'before_meal', 'with_water', 'any_time'];

export const AddMedicationScreen: React.FC<AddMedicationScreenProps> = ({
  editingMedication,
  preferences,
  onSaveMedication,
  onCancel,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(editingMedication?.name ?? '');
  const [strength, setStrength] = useState(editingMedication?.strength ?? '');
  const [purpose, setPurpose] = useState(editingMedication?.purpose ?? '');
  const [quantity, setQuantity] = useState<number>(editingMedication?.quantity ?? 1);
  const [shape, setShape] = useState<PillShape>(editingMedication?.shape ?? 'round');
  const [color, setColor] = useState<PillColor>(editingMedication?.color ?? 'blue');
  const [slots, setSlots] = useState<TimeSlot[]>(
    editingMedication?.slots ?? ['morning']
  );
  const [mealContext, setMealContext] = useState<MealContext>(
    editingMedication?.mealContext ?? 'with_water'
  );
  const [customGuidance, setCustomGuidance] = useState(
    editingMedication?.spokenGuidance ?? ''
  );
  const [guidanceEditedManually, setGuidanceEditedManually] = useState(
    Boolean(editingMedication?.spokenGuidance)
  );
  const [prescriptionImage, setPrescriptionImage] = useState<string | undefined>(
    editingMedication?.prescriptionImage
  );
  const [prescriptionFileName, setPrescriptionFileName] = useState<string | undefined>(
    editingMedication?.prescriptionFileName
  );
  const [zoomOpen, setZoomOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (guidanceEditedManually) return;
    const qtyWord = quantity === 1 ? 'one' : quantity === 2 ? 'two' : String(quantity);
    const colorWord = PILL_COLOR_META[color].label.toLowerCase();
    const shapeWord = PILL_SHAPE_META[shape].label.toLowerCase();
    const slotText =
      slots.length > 0
        ? slots.map((s) => SLOT_META[s].spokenPeriod).join(' and ')
        : 'scheduled time';
    const medLabel = name.trim() || 'your medication';
    const mealPhrase = MEAL_META[mealContext].shortCue.toLowerCase();

    setCustomGuidance(
      `Take ${qtyWord} ${colorWord} ${shapeWord} of ${medLabel} in the ${slotText} (${mealPhrase}).`
    );
  }, [name, quantity, shape, color, slots, mealContext, guidanceEditedManually]);

  const handleImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select an image file (JPG, PNG, WebP, or HEIC).');
      return;
    }
    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPrescriptionImage(reader.result);
        setPrescriptionFileName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleImageFile(file);
  };

  const toggleSlot = (slot: TimeSlot) => {
    setSlots((prev) =>
      prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Please enter the medication name.');
      return;
    }
    if (!strength.trim()) {
      setErrorMsg('Please enter the strength or dosage (for example, 10 mg).');
      return;
    }
    if (slots.length === 0) {
      setErrorMsg('Please select at least one daily time slot.');
      return;
    }

    setErrorMsg('');

    const medication: Medication = {
      id: editingMedication?.id ?? `med-${Date.now()}`,
      name: name.trim(),
      strength: strength.trim(),
      quantity,
      shape,
      color,
      slots,
      mealContext,
      purpose: purpose.trim(),
      spokenGuidance: customGuidance.trim(),
      prescriptionImage,
      prescriptionFileName,
      active: editingMedication?.active ?? true,
      createdAt: editingMedication?.createdAt ?? new Date().toISOString(),
    };

    onSaveMedication(medication, Boolean(editingMedication));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)]">
            {editingMedication ? `Edit ${editingMedication.name}` : 'Add Prescription & Medication'}
          </h1>
          <p className="text-base text-[var(--ink-secondary)] mt-1">
            Attach a clear prescription photo for reference and configure visual & audio pill guidance.
          </p>
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] font-semibold text-sm self-start sm:self-auto hover:bg-[var(--surface-subtle)]"
        >
          Cancel
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        {/* Left Column: Prescription Photo Upload & Visual Preview */}
        <section className="lg:col-span-5 space-y-5">
          <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Camera className="w-5 h-5 text-[var(--accent-primary)]" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold">
                  Prescription Photo Preview
                </h2>
              </div>
              {!prescriptionImage && (
                <button
                  type="button"
                  onClick={() => {
                    setPrescriptionImage(buildSamplePrescriptionDataUrl());
                    setPrescriptionFileName('sample-prescription-label.svg');
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] text-xs font-semibold hover:bg-slate-200"
                >
                  Load Sample Label
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImageFile(file);
              }}
              className="sr-only"
              id="rx-image-input"
            />

            {!prescriptionImage ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`rounded-2xl border-2 border-dashed p-8 text-center space-y-4 transition-colors ${
                  dragOver
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)]'
                }`}
              >
                <div className="w-14 h-14 rounded-2xl bg-[var(--surface-card)] border border-[var(--border-hairline)] flex items-center justify-center mx-auto">
                  <Upload className="w-7 h-7 text-[var(--accent-primary)]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-[var(--ink-primary)]">
                    Upload or capture prescription bottle label
                  </p>
                  <p className="text-sm text-[var(--ink-muted)]">
                    Drag an image here or choose a photo from your camera or device.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white font-semibold inline-flex items-center gap-2"
                >
                  <FileImage className="w-4 h-4" aria-hidden="true" />
                  <span>Choose Photo</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative rounded-2xl overflow-hidden border border-[var(--border-hairline)] bg-slate-100">
                  <img
                    src={prescriptionImage}
                    alt="Uploaded prescription label preview"
                    className="w-full max-h-72 object-contain bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    aria-label="Enlarge prescription preview"
                    className="absolute bottom-3 right-3 min-h-[44px] px-3 py-2 rounded-xl bg-slate-900/85 text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-900"
                  >
                    <Maximize2 className="w-4 h-4" aria-hidden="true" />
                    <span>Enlarge</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                  <span className="truncate font-mono-tabular">
                    {prescriptionFileName ?? 'prescription-photo'}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] font-semibold text-[var(--ink-primary)]"
                    >
                      Replace
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPrescriptionImage(undefined);
                        setPrescriptionFileName(undefined);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 text-red-800 font-semibold inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <p className="text-xs text-[var(--ink-muted)] leading-relaxed pt-1 border-t border-[var(--border-hairline)]">
              Saved locally in your browser for visual reference. Enter the medication details manually on the right; automated label scanning is reserved for a future phase.
            </p>
          </div>

          {/* Live Pill Preview Box */}
          <div className="bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">
              Patient Visual Appearance Preview
            </h2>
            <div className="rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border-hairline)] p-6 flex flex-col items-center text-center gap-3">
              <DoseQuantityVisual
                shape={shape}
                color={color}
                quantity={quantity}
                size="lg"
              />
              <div className="font-display text-xl font-bold">
                {name.trim() || 'Medication Name'} {strength.trim() || ''}
              </div>
              <div className="flex items-center gap-3 text-sm text-[var(--ink-secondary)]">
                <MealContextVisual mealContext={mealContext} size="sm" />
                <span>
                  {quantity} {quantity === 1 ? 'pill' : 'pills'} ·{' '}
                  {MEAL_META[mealContext].shortCue}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Right Column: Manual Medication Entry Form */}
        <section className="lg:col-span-7 bg-[var(--surface-card)] border border-[var(--border-hairline)] rounded-3xl p-5 sm:p-7 space-y-6">
          <h2 className="font-display text-xl font-bold">Medication Details</h2>

          {errorMsg && (
            <div
              role="alert"
              className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-900 font-semibold text-sm"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="med-name"
                className="block text-sm font-semibold text-[var(--ink-secondary)] mb-1.5"
              >
                Medication Name *
              </label>
              <input
                id="med-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Lisinopril"
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-base focus:outline-2 focus:outline-[var(--accent-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="med-strength"
                className="block text-sm font-semibold text-[var(--ink-secondary)] mb-1.5"
              >
                Strength / Dose *
              </label>
              <input
                id="med-strength"
                type="text"
                value={strength}
                onChange={(e) => setStrength(e.target.value)}
                placeholder="e.g. 10 mg"
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-base focus:outline-2 focus:outline-[var(--accent-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="med-purpose"
                className="block text-sm font-semibold text-[var(--ink-secondary)] mb-1.5"
              >
                What It Supports (Optional)
              </label>
              <input
                id="med-purpose"
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="e.g. Blood pressure support"
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-base focus:outline-2 focus:outline-[var(--accent-primary)]"
              />
            </div>

            <div>
              <span className="block text-sm font-semibold text-[var(--ink-secondary)] mb-1.5">
                Pills Per Dose
              </span>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setQuantity(num)}
                    className={`min-h-[48px] rounded-xl font-bold text-base tabular-nums border transition-colors ${
                      quantity === num
                        ? 'bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]'
                        : 'bg-[var(--surface-canvas)] text-[var(--ink-primary)] border-[var(--border-hairline)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Pill Shape & Color Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-[var(--border-hairline)]">
            <div>
              <span className="block text-sm font-semibold text-[var(--ink-secondary)] mb-2">
                Pill Shape
              </span>
              <div className="grid grid-cols-2 gap-2">
                {ALL_SHAPES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setShape(s)}
                    className={`min-h-[48px] px-3 py-2 rounded-xl border text-sm font-semibold text-left transition-colors ${
                      shape === s
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                        : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    {PILL_SHAPE_META[s].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold text-[var(--ink-secondary)] mb-2">
                Pill Color
              </span>
              <div className="grid grid-cols-2 gap-2">
                {ALL_COLORS.map((c) => {
                  const meta = PILL_COLOR_META[c];
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      className={`min-h-[48px] px-3 py-2 rounded-xl border text-sm font-semibold flex items-center gap-2.5 transition-colors ${
                        color === c
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border shrink-0"
                        style={{
                          backgroundColor: meta.fill,
                          borderColor: meta.stroke,
                        }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Schedule Time Slots */}
          <div className="pt-2 border-t border-[var(--border-hairline)]">
            <span className="block text-sm font-semibold text-[var(--ink-secondary)] mb-2">
              Daily Time Slots *
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ALL_SLOTS.map((slot) => {
                const selected = slots.includes(slot);
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => toggleSlot(slot)}
                    aria-pressed={selected}
                    className={`min-h-[56px] p-3 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'bg-[var(--accent-primary)] text-white border-[var(--accent-primary)]'
                        : 'bg-[var(--surface-canvas)] text-[var(--ink-primary)] border-[var(--border-hairline)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <div className="font-semibold text-sm">{SLOT_META[slot].label}</div>
                    <div
                      className={`text-xs font-mono-tabular mt-0.5 ${
                        selected ? 'text-white/90' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {SLOT_META[slot].defaultTime}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Meal Guidance */}
          <div>
            <span className="block text-sm font-semibold text-[var(--ink-secondary)] mb-2">
              Intake Guidance
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ALL_MEALS.map((meal) => (
                <button
                  key={meal}
                  type="button"
                  onClick={() => setMealContext(meal)}
                  className={`min-h-[52px] px-4 py-2.5 rounded-xl border text-left text-sm font-semibold flex items-center gap-3 transition-colors ${
                    mealContext === meal
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border-hairline)] bg-[var(--surface-canvas)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  <MealContextVisual mealContext={meal} size="sm" />
                  <span>{MEAL_META[meal].label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Spoken Guidance Text */}
          <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="med-spoken"
                className="text-sm font-semibold text-[var(--ink-secondary)]"
              >
                Spoken Patient Instruction
              </label>
              <button
                type="button"
                onClick={() => speakText(customGuidance, preferences.speechSpeed)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-200"
              >
                <Volume2 className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
                <span>Hear Preview</span>
              </button>
            </div>
            <textarea
              id="med-spoken"
              rows={3}
              value={customGuidance}
              onChange={(e) => {
                setGuidanceEditedManually(true);
                setCustomGuidance(e.target.value);
              }}
              className="w-full p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-canvas)] text-base focus:outline-2 focus:outline-[var(--accent-primary)]"
            />
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              className="flex-1 min-h-[56px] px-6 py-3 rounded-2xl bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-white font-display font-bold text-lg inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Check className="w-5 h-5" aria-hidden="true" />
              <span>
                {editingMedication ? 'Save Medication Changes' : 'Save to Daily Plan'}
              </span>
            </button>
          </div>
        </section>
      </form>

      {/* Enlarged Prescription Photo Modal */}
      {zoomOpen && prescriptionImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged prescription label preview"
        >
          <div className="bg-[var(--surface-card)] rounded-2xl max-w-3xl w-full p-4 space-y-3 border border-[var(--border-hairline)]">
            <div className="flex items-center justify-between">
              <span className="font-display font-bold">
                {prescriptionFileName ?? 'Prescription Label'}
              </span>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                aria-label="Close enlarged preview"
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border-hairline)] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={prescriptionImage}
              alt="Enlarged prescription label"
              className="w-full max-h-[75vh] object-contain rounded-xl bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};
