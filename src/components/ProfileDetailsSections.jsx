import { motion, AnimatePresence } from 'framer-motion'
import { User, Siren, Car, Shield, ChevronDown, Check, AlertTriangle } from 'lucide-react'
import { FormField, inputClass, selectClass } from './FormField'

export const PROFILE_SECTIONS = [
  {
    id: 'personal',
    label: 'Personal',
    emoji: '👤',
    icon: User,
    iconClass: 'bg-primary/15 text-primary',
  },
  {
    id: 'emergency',
    label: 'Emergency',
    emoji: '🚨',
    icon: Siren,
    iconClass: 'bg-emergency/15 text-emergency',
  },
  {
    id: 'vehicle',
    label: 'Vehicle',
    emoji: '🚗',
    icon: Car,
    iconClass: 'bg-accent/15 text-accent',
  },
  {
    id: 'safety',
    label: 'Safety',
    emoji: '🛡',
    icon: Shield,
    iconClass: 'bg-success/15 text-success',
  },
]

const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const vehicleTypes = ['Car', 'Bike', 'Scooter', 'Truck', 'Other']
const fuelTypes = ['Petrol', 'Diesel', 'CNG', 'Electric', 'Hybrid']

export function getSectionCompletion(form, sectionId) {
  switch (sectionId) {
    case 'personal':
      return form.full_name?.trim() ? 'complete' : 'incomplete'
    case 'emergency':
      return form.emergency_contact_phone?.replace(/\D/g, '').length >= 10 ? 'complete' : 'incomplete'
    case 'vehicle':
      if (form.has_vehicle === false) return 'complete'
      if (form.has_vehicle === true) return form.vehicle_type ? 'complete' : 'incomplete'
      return 'incomplete'
    case 'safety':
      return 'complete'
    default:
      return 'incomplete'
  }
}

function SectionStatusLine({ form, section }) {
  const status = getSectionCompletion(form, section.id)
  const Icon = status === 'complete' ? Check : AlertTriangle
  const color = status === 'complete' ? 'text-success' : 'text-warning'

  return (
    <p className={`flex items-center gap-1.5 text-xs ${color}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" />
      {section.label} {status === 'complete' ? 'Complete' : 'Incomplete'}
    </p>
  )
}

function SectionFields({ sectionId, form, set, setForm, nameError, safetyNote }) {
  switch (sectionId) {
    case 'personal':
      return (
        <>
          <FormField label="Full name *">
            <input
              className={`${inputClass} ${nameError ? 'border-emergency/50' : ''}`}
              value={form.full_name}
              onChange={(e) => set('full_name', e.target.value)}
              placeholder="Your name"
              autoComplete="name"
            />
            {nameError && <p className="mt-1.5 text-sm text-emergency">{nameError}</p>}
          </FormField>
          <FormField label="Phone number">
            <input
              className={inputClass}
              inputMode="tel"
              value={form.phone}
              onChange={(e) => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="10-digit mobile"
            />
          </FormField>
          <FormField label="Email">
            <input
              className={inputClass}
              type="email"
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
              autoComplete="email"
            />
          </FormField>
          <FormField label="Date of birth">
            <input
              className={inputClass}
              type="date"
              value={form.date_of_birth || ''}
              onChange={(e) => set('date_of_birth', e.target.value)}
            />
          </FormField>
          <FormField label="Gender">
            <select
              className={selectClass}
              value={form.gender || ''}
              onChange={(e) => set('gender', e.target.value)}
            >
              <option value="">Select</option>
              <option>Male</option>
              <option>Female</option>
              <option>Other</option>
              <option>Prefer not to say</option>
            </select>
          </FormField>
          <FormField label="Blood group">
            <div className="flex flex-wrap gap-2">
              {bloodGroups.map((bg) => (
                <button
                  key={bg}
                  type="button"
                  onClick={() => set('blood_group', bg)}
                  className={`rounded-xl px-3 py-2 text-sm font-medium ${
                    form.blood_group === bg
                      ? 'bg-emergency/20 text-emergency ring-1 ring-emergency/40'
                      : 'bg-white/5 text-text-secondary'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </FormField>
          <FormField label="Home city">
            <input
              className={inputClass}
              value={form.home_city}
              onChange={(e) => set('home_city', e.target.value)}
              placeholder="e.g. Bengaluru"
            />
          </FormField>
        </>
      )

    case 'emergency':
      return (
        <>
          <FormField label="Emergency contact first name">
            <input
              className={inputClass}
              value={form.emergency_contact_first_name}
              onChange={(e) => set('emergency_contact_first_name', e.target.value)}
              placeholder="Rahul"
            />
          </FormField>
          <FormField label="Emergency contact last name">
            <input
              className={inputClass}
              value={form.emergency_contact_last_name}
              onChange={(e) => set('emergency_contact_last_name', e.target.value)}
              placeholder="Sharma"
            />
          </FormField>
          <FormField label="Relationship">
            <input
              className={inputClass}
              value={form.emergency_contact_relation}
              onChange={(e) => set('emergency_contact_relation', e.target.value)}
              placeholder="Brother, Parent, Spouse..."
            />
          </FormField>
          <FormField label="Phone number">
            <input
              className={inputClass}
              inputMode="tel"
              value={form.emergency_contact_phone}
              onChange={(e) =>
                set('emergency_contact_phone', e.target.value.replace(/\D/g, '').slice(0, 10))
              }
              placeholder="10-digit mobile"
            />
          </FormField>
          <FormField label="Medical conditions">
            <textarea
              className={`${inputClass} resize-none`}
              rows={2}
              value={form.medical_conditions}
              onChange={(e) => set('medical_conditions', e.target.value)}
            />
          </FormField>
          <FormField label="Allergies">
            <textarea
              className={`${inputClass} resize-none`}
              rows={2}
              value={form.allergies}
              onChange={(e) => set('allergies', e.target.value)}
            />
          </FormField>
          <FormField label="Current medication">
            <textarea
              className={`${inputClass} resize-none`}
              rows={2}
              value={form.current_medication}
              onChange={(e) => set('current_medication', e.target.value)}
            />
          </FormField>
        </>
      )

    case 'vehicle':
      return (
        <>
          <FormField label="Do you own or regularly use a vehicle?">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => set('has_vehicle', true)}
                className={`flex-1 rounded-xl py-3 text-sm font-semibold ${
                  form.has_vehicle === true
                    ? 'bg-primary text-white'
                    : 'bg-white/5 text-text-secondary'
                }`}
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => {
                  setForm((f) => ({
                    ...f,
                    has_vehicle: false,
                    vehicle_type: '',
                    vehicle_model: '',
                    vehicle_number: '',
                    fuel_type: '',
                    insurance_provider: '',
                    policy_number: '',
                    roadside_assistance_number: '',
                  }))
                }}
                className={`flex-1 rounded-xl py-3 text-sm font-semibold ${
                  form.has_vehicle === false
                    ? 'bg-primary text-white'
                    : 'bg-white/5 text-text-secondary'
                }`}
              >
                No vehicle
              </button>
            </div>
          </FormField>

          {form.has_vehicle === true && (
            <>
              <FormField label="Vehicle type">
                <div className="flex flex-wrap gap-2">
                  {vehicleTypes.map((vt) => (
                    <button
                      key={vt}
                      type="button"
                      onClick={() => set('vehicle_type', vt)}
                      className={`rounded-xl px-3 py-2 text-sm ${
                        form.vehicle_type === vt
                          ? 'bg-primary/20 text-primary ring-1 ring-primary/40'
                          : 'bg-white/5 text-text-secondary'
                      }`}
                    >
                      {vt}
                    </button>
                  ))}
                </div>
              </FormField>
              <FormField label="Vehicle model">
                <input
                  className={inputClass}
                  value={form.vehicle_model}
                  onChange={(e) => set('vehicle_model', e.target.value)}
                  placeholder="e.g. Honda City"
                />
              </FormField>
              <FormField label="Vehicle number">
                <input
                  className={inputClass}
                  value={form.vehicle_number}
                  onChange={(e) => set('vehicle_number', e.target.value.toUpperCase())}
                />
              </FormField>
              <FormField label="Fuel type">
                <div className="flex flex-wrap gap-2">
                  {fuelTypes.map((ft) => (
                    <button
                      key={ft}
                      type="button"
                      onClick={() => set('fuel_type', ft)}
                      className={`rounded-xl px-3 py-2 text-sm ${
                        form.fuel_type === ft
                          ? 'bg-accent/20 text-accent ring-1 ring-accent/40'
                          : 'bg-white/5 text-text-secondary'
                      }`}
                    >
                      {ft}
                    </button>
                  ))}
                </div>
              </FormField>
              <FormField label="Insurance provider">
                <input
                  className={inputClass}
                  value={form.insurance_provider}
                  onChange={(e) => set('insurance_provider', e.target.value)}
                />
              </FormField>
              <FormField label="Policy number">
                <input
                  className={inputClass}
                  value={form.policy_number}
                  onChange={(e) => set('policy_number', e.target.value)}
                />
              </FormField>
              <FormField label="Roadside assistance number">
                <input
                  className={inputClass}
                  inputMode="tel"
                  value={form.roadside_assistance_number}
                  onChange={(e) => set('roadside_assistance_number', e.target.value)}
                />
              </FormField>
            </>
          )}
        </>
      )

    case 'safety':
      return (
        <>
          {safetyNote}
          <label className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-card px-4 py-4">
            <span className="text-sm font-medium">Allow location sharing</span>
            <input
              type="checkbox"
              checked={!!form.allow_location_sharing}
              onChange={(e) => set('allow_location_sharing', e.target.checked)}
            />
          </label>
          <label className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-card px-4 py-4">
            <span className="text-sm font-medium">Alert trusted contacts on SOS</span>
            <input
              type="checkbox"
              checked={!!form.allow_emergency_alert}
              onChange={(e) => set('allow_emergency_alert', e.target.checked)}
            />
          </label>
          <FormField label="Preferred contact method">
            <div className="flex flex-wrap gap-2">
              {['call', 'sms', 'whatsapp'].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => set('preferred_contact_method', m)}
                  className={`flex-1 min-w-[80px] rounded-xl py-2.5 text-sm font-semibold capitalize ${
                    form.preferred_contact_method === m
                      ? 'bg-primary text-white'
                      : 'bg-white/5 text-text-secondary'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </FormField>
        </>
      )

    default:
      return null
  }
}

export function ProfileDetailsAccordion({
  form,
  set,
  setForm,
  openSection,
  onOpenSection,
  nameError,
  safetyNote = null,
  sectionRefs,
}) {
  return (
    <div className="space-y-3">
      {PROFILE_SECTIONS.map((section) => {
        const isOpen = openSection === section.id
        const status = getSectionCompletion(form, section.id)

        return (
          <div
            key={section.id}
            ref={(el) => {
              if (sectionRefs) sectionRefs.current[section.id] = el
            }}
            className={`overflow-hidden rounded-2xl border transition-colors ${
              isOpen ? 'border-primary/25 bg-card' : 'border-white/[0.08] bg-card/80'
            }`}
          >
            <button
              type="button"
              onClick={() => onOpenSection(section.id)}
              className="flex w-full items-center gap-3 px-4 py-4 text-left active:bg-white/5"
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-xl ${section.iconClass}`}
              >
                <span className="sr-only">{section.label}</span>
                <span aria-hidden>{section.emoji}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold">{section.label}</p>
                <p
                  className={`mt-0.5 text-xs ${
                    status === 'complete' ? 'text-success' : 'text-text-secondary'
                  }`}
                >
                  {status === 'complete' ? 'Complete' : 'Tap to fill in'}
                </p>
              </div>
              <motion.div
                animate={{ rotate: isOpen ? 180 : 0 }}
                transition={{ duration: 0.2 }}
                className="shrink-0 text-text-secondary"
              >
                <ChevronDown className="h-5 w-5" />
              </motion.div>
            </button>

            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  key="panel"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
                  className="overflow-hidden"
                >
                  <div className="space-y-3 border-t border-white/[0.06] px-4 pb-4 pt-3">
                    <SectionFields
                      sectionId={section.id}
                      form={form}
                      set={set}
                      setForm={setForm}
                      nameError={nameError}
                      safetyNote={safetyNote}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}

export function SectionCompletionSummary({ form }) {
  return (
    <div className="mt-3 space-y-1.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
      {PROFILE_SECTIONS.map((section) => (
        <SectionStatusLine key={section.id} form={form} section={section} />
      ))}
    </div>
  )
}
