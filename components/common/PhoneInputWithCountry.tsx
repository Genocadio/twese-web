'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface CountryOption {
  code: string
  name: string
  dialCode: string
  flag: string
  minDigits: number
  maxDigits: number
  placeholder: string
  /** Optional regex tested against national digits (after stripping leading 0). */
  pattern?: RegExp
}

export const COUNTRIES: CountryOption[] = [
  // East & Central Africa (most frequent for Twese / CavGo)
  { code: 'RW', name: 'Rwanda', dialCode: '+250', flag: '🇷🇼', minDigits: 9, maxDigits: 9, placeholder: '788 123 456', pattern: /^(7[2389]\d{7}|25\d{7})$/ },
  { code: 'KE', name: 'Kenya', dialCode: '+254', flag: '🇰🇪', minDigits: 9, maxDigits: 9, placeholder: '712 345 678', pattern: /^[17]\d{8}$/ },
  { code: 'UG', name: 'Uganda', dialCode: '+256', flag: '🇺🇬', minDigits: 9, maxDigits: 9, placeholder: '772 123 456', pattern: /^[37]\d{8}$/ },
  { code: 'TZ', name: 'Tanzania', dialCode: '+255', flag: '🇹🇿', minDigits: 9, maxDigits: 9, placeholder: '712 345 678', pattern: /^[67]\d{8}$/ },
  { code: 'BI', name: 'Burundi', dialCode: '+257', flag: '🇧🇮', minDigits: 8, maxDigits: 8, placeholder: '79 123 456' },
  { code: 'CD', name: 'DR Congo', dialCode: '+243', flag: '🇨🇩', minDigits: 9, maxDigits: 9, placeholder: '812 345 678' },
  { code: 'SS', name: 'South Sudan', dialCode: '+211', flag: '🇸🇸', minDigits: 9, maxDigits: 9, placeholder: '912 345 678' },
  { code: 'ET', name: 'Ethiopia', dialCode: '+251', flag: '🇪🇹', minDigits: 9, maxDigits: 9, placeholder: '911 234 567' },
  { code: 'SO', name: 'Somalia', dialCode: '+252', flag: '🇸🇴', minDigits: 8, maxDigits: 9, placeholder: '61 234 5678' },
  { code: 'ZM', name: 'Zambia', dialCode: '+260', flag: '🇿🇲', minDigits: 9, maxDigits: 9, placeholder: '97 123 4567' },
  { code: 'MW', name: 'Malawi', dialCode: '+265', flag: '🇲🇼', minDigits: 9, maxDigits: 9, placeholder: '991 234 567' },
  { code: 'MZ', name: 'Mozambique', dialCode: '+258', flag: '🇲🇿', minDigits: 9, maxDigits: 9, placeholder: '82 123 4567' },
  { code: 'ZW', name: 'Zimbabwe', dialCode: '+263', flag: '🇿🇼', minDigits: 9, maxDigits: 9, placeholder: '71 234 5678' },
  { code: 'BW', name: 'Botswana', dialCode: '+267', flag: '🇧🇼', minDigits: 8, maxDigits: 8, placeholder: '71 123 456' },
  { code: 'ZA', name: 'South Africa', dialCode: '+27', flag: '🇿🇦', minDigits: 9, maxDigits: 9, placeholder: '82 123 4567' },
  { code: 'NG', name: 'Nigeria', dialCode: '+234', flag: '🇳🇬', minDigits: 10, maxDigits: 10, placeholder: '802 123 4567' },
  { code: 'GH', name: 'Ghana', dialCode: '+233', flag: '🇬🇭', minDigits: 9, maxDigits: 9, placeholder: '24 123 4567' },
  { code: 'CM', name: 'Cameroon', dialCode: '+237', flag: '🇨🇲', minDigits: 9, maxDigits: 9, placeholder: '671 234 567' },
  { code: 'SN', name: 'Senegal', dialCode: '+221', flag: '🇸🇳', minDigits: 9, maxDigits: 9, placeholder: '77 123 4567' },
  { code: 'CI', name: "Côte d'Ivoire", dialCode: '+225', flag: '🇨🇮', minDigits: 10, maxDigits: 10, placeholder: '07 12 34 56 78' },
  { code: 'EG', name: 'Egypt', dialCode: '+20', flag: '🇪🇬', minDigits: 10, maxDigits: 10, placeholder: '100 123 4567' },
  { code: 'MA', name: 'Morocco', dialCode: '+212', flag: '🇲🇦', minDigits: 9, maxDigits: 9, placeholder: '612 345 678' },
  // Europe
  { code: 'BE', name: 'Belgium', dialCode: '+32', flag: '🇧🇪', minDigits: 9, maxDigits: 9, placeholder: '470 12 34 56' },
  { code: 'FR', name: 'France', dialCode: '+33', flag: '🇫🇷', minDigits: 9, maxDigits: 9, placeholder: '6 12 34 56 78' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', flag: '🇬🇧', minDigits: 10, maxDigits: 10, placeholder: '7700 900123' },
  { code: 'DE', name: 'Germany', dialCode: '+49', flag: '🇩🇪', minDigits: 10, maxDigits: 11, placeholder: '151 23456789' },
  { code: 'NL', name: 'Netherlands', dialCode: '+31', flag: '🇳🇱', minDigits: 9, maxDigits: 9, placeholder: '6 12345678' },
  { code: 'CH', name: 'Switzerland', dialCode: '+41', flag: '🇨🇭', minDigits: 9, maxDigits: 9, placeholder: '79 123 45 67' },
  { code: 'IT', name: 'Italy', dialCode: '+39', flag: '🇮🇹', minDigits: 9, maxDigits: 10, placeholder: '312 345 6789' },
  { code: 'ES', name: 'Spain', dialCode: '+34', flag: '🇪🇸', minDigits: 9, maxDigits: 9, placeholder: '612 34 56 78' },
  { code: 'PT', name: 'Portugal', dialCode: '+351', flag: '🇵🇹', minDigits: 9, maxDigits: 9, placeholder: '912 345 678' },
  { code: 'SE', name: 'Sweden', dialCode: '+46', flag: '🇸🇪', minDigits: 9, maxDigits: 9, placeholder: '70 123 45 67' },
  { code: 'NO', name: 'Norway', dialCode: '+47', flag: '🇳🇴', minDigits: 8, maxDigits: 8, placeholder: '412 34 567' },
  { code: 'PL', name: 'Poland', dialCode: '+48', flag: '🇵🇱', minDigits: 9, maxDigits: 9, placeholder: '512 345 678' },
  { code: 'TR', name: 'Turkey', dialCode: '+90', flag: '🇹🇷', minDigits: 10, maxDigits: 10, placeholder: '532 123 4567' },
  // Americas
  { code: 'US', name: 'United States', dialCode: '+1', flag: '🇺🇸', minDigits: 10, maxDigits: 10, placeholder: '202 555 0147' },
  { code: 'CA', name: 'Canada', dialCode: '+1', flag: '🇨🇦', minDigits: 10, maxDigits: 10, placeholder: '416 555 0198' },
  { code: 'BR', name: 'Brazil', dialCode: '+55', flag: '🇧🇷', minDigits: 10, maxDigits: 11, placeholder: '11 91234 5678' },
  { code: 'MX', name: 'Mexico', dialCode: '+52', flag: '🇲🇽', minDigits: 10, maxDigits: 10, placeholder: '55 1234 5678' },
  // Middle East & Asia-Pacific
  { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', flag: '🇦🇪', minDigits: 9, maxDigits: 9, placeholder: '50 123 4567' },
  { code: 'QA', name: 'Qatar', dialCode: '+974', flag: '🇶🇦', minDigits: 8, maxDigits: 8, placeholder: '5512 3456' },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', flag: '🇸🇦', minDigits: 9, maxDigits: 9, placeholder: '50 123 4567' },
  { code: 'IN', name: 'India', dialCode: '+91', flag: '🇮🇳', minDigits: 10, maxDigits: 10, placeholder: '98765 43210' },
  { code: 'CN', name: 'China', dialCode: '+86', flag: '🇨🇳', minDigits: 11, maxDigits: 11, placeholder: '138 0013 8000' },
  { code: 'JP', name: 'Japan', dialCode: '+81', flag: '🇯🇵', minDigits: 10, maxDigits: 10, placeholder: '90 1234 5678' },
  { code: 'KR', name: 'South Korea', dialCode: '+82', flag: '🇰🇷', minDigits: 9, maxDigits: 10, placeholder: '10 1234 5678' },
  { code: 'SG', name: 'Singapore', dialCode: '+65', flag: '🇸🇬', minDigits: 8, maxDigits: 8, placeholder: '8123 4567' },
  { code: 'AU', name: 'Australia', dialCode: '+61', flag: '🇦🇺', minDigits: 9, maxDigits: 9, placeholder: '412 345 678' },
]

const DEFAULT_COUNTRY = COUNTRIES[0] // Rwanda (+250)

// Sorted longest dialCode first so "+250" matches before "+25" or "+2"
const COUNTRIES_BY_DIAL_LEN = [...COUNTRIES].sort((a, b) => b.dialCode.length - a.dialCode.length)

/** Find a country by ISO code (e.g. "RW"), falling back to Rwanda. */
function findCountryByIso(iso?: string): CountryOption {
  if (!iso) return DEFAULT_COUNTRY
  const upper = iso.trim().toUpperCase()
  return COUNTRIES.find((c) => c.code === upper) ?? DEFAULT_COUNTRY
}

/** Parse an E.164 or raw phone string into { country, nationalDigits }. */
function parsePhoneValue(raw: string, fallbackCountry: CountryOption): { country: CountryOption; national: string } {
  const trimmed = (raw || '').trim()
  if (!trimmed) return { country: fallbackCountry, national: '' }

  if (trimmed.startsWith('+')) {
    const cleaned = '+' + trimmed.slice(1).replace(/\D/g, '')
    const matched = COUNTRIES_BY_DIAL_LEN.find((c) => cleaned.startsWith(c.dialCode))
    if (matched) {
      let rest = cleaned.slice(matched.dialCode.length)
      if (rest.startsWith('0') && matched.code !== 'IT' && matched.code !== 'CI') {
        rest = rest.replace(/^0+/, '')
      }
      return { country: matched, national: rest }
    }
  }

  let digits = trimmed.replace(/\D/g, '')
  const dialDigits = fallbackCountry.dialCode.slice(1)
  if (digits.startsWith(dialDigits) && digits.length > fallbackCountry.maxDigits) {
    digits = digits.slice(dialDigits.length)
  }
  if (digits.startsWith('0') && fallbackCountry.code !== 'IT' && fallbackCountry.code !== 'CI') {
    digits = digits.replace(/^0+/, '')
  }
  return { country: fallbackCountry, national: digits }
}

/** Light visual grouping for national digits (e.g. 788 123 456). */
function formatNationalDisplay(digits: string): string {
  if (!digits) return ''
  if (digits.length <= 3) return digits
  if (digits.length <= 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`
  if (digits.length <= 9) return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 10)}${digits.length > 10 ? ' ' + digits.slice(10) : ''}`
}

export interface PhoneValidationResult {
  valid: boolean
  message?: string
}

/** Validate an E.164 phone number against its country rules. */
export function validatePhoneNumber(e164: string, country?: CountryOption): PhoneValidationResult {
  const trimmed = (e164 || '').trim()
  if (!trimmed) {
    return { valid: false, message: 'Phone number is required' }
  }
  const parsed = parsePhoneValue(trimmed, country ?? DEFAULT_COUNTRY)
  const target = country ?? parsed.country
  const digits = parsed.national

  if (digits.length < target.minDigits) {
    const needed = target.minDigits === target.maxDigits
      ? `${target.minDigits} digits`
      : `${target.minDigits}–${target.maxDigits} digits`
    return { valid: false, message: `Enter ${needed} for ${target.name} (${target.dialCode})` }
  }
  if (digits.length > target.maxDigits) {
    return { valid: false, message: `Too many digits for ${target.name} (max ${target.maxDigits})` }
  }
  if (target.pattern && !target.pattern.test(digits)) {
    return { valid: false, message: `Invalid ${target.name} number (e.g. ${target.placeholder})` }
  }
  return { valid: true }
}

export function isValidPhoneNumber(e164: string): boolean {
  return validatePhoneNumber(e164).valid
}

function normalizePhoneDigits(raw: string): string {
  let digits = (raw || '').replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  while (digits.startsWith('0') && digits.length > 1) {
    digits = digits.slice(1)
  }
  return digits
}

/** True when two phone strings refer to the same number (tolerating +250 vs 078... formats). */
export function areSamePhoneNumbers(rawA: string, rawB: string): boolean {
  const a = normalizePhoneDigits(rawA)
  const b = normalizePhoneDigits(rawB)
  if (!a || !b) return false
  if (a === b) return true
  if (a.length <= 9 && b.length > 9 && b.endsWith(a)) return true
  if (b.length <= 9 && a.length > 9 && a.endsWith(b)) return true
  return false
}

interface PhoneInputWithCountryProps {
  value: string
  onChange: (e164Value: string) => void
  defaultCountry?: string
  placeholder?: string
  required?: boolean
  disabled?: boolean
  className?: string
  'aria-label'?: string
}

export function PhoneInputWithCountry({
  value,
  onChange,
  defaultCountry = 'RW',
  placeholder,
  required = false,
  disabled = false,
  className,
  'aria-label': ariaLabel = 'Phone number',
}: PhoneInputWithCountryProps) {
  const initialCountry = useMemo(() => findCountryByIso(defaultCountry), [defaultCountry])
  const [selectedCountry, setSelectedCountry] = useState<CountryOption>(() =>
    value ? parsePhoneValue(value, initialCountry).country : initialCountry,
  )
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [touched, setTouched] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const phoneInputRef = useRef<HTMLInputElement>(null)

  // Keep selectedCountry synced if an external E.164 value with a different country is set (e.g. form reset)
  useEffect(() => {
    if (!value) return
    const parsed = parsePhoneValue(value, selectedCountry)
    if (parsed.country.code !== selectedCountry.code && value.startsWith('+')) {
      setSelectedCountry(parsed.country)
    }
  }, [value, selectedCountry])

  // Close dropdown on click outside
  useEffect(() => {
    if (!open) return
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  // Focus search input whenever dropdown opens
  useEffect(() => {
    if (open) {
      setSearch('')
      requestAnimationFrame(() => searchInputRef.current?.focus())
    }
  }, [open])

  const nationalDigits = useMemo(
    () => parsePhoneValue(value, selectedCountry).national,
    [value, selectedCountry],
  )

  const filteredCountries = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return COUNTRIES
    const qDigits = q.replace(/[^\d+]/g, '')
    return COUNTRIES.filter((c) => {
      if (c.name.toLowerCase().includes(q)) return true
      if (c.code.toLowerCase().includes(q)) return true
      if (qDigits && (c.dialCode.includes(qDigits) || c.dialCode.slice(1).includes(qDigits))) return true
      return false
    })
  }, [search])

  const validation = useMemo(
    () => (nationalDigits.length > 0 ? validatePhoneNumber(`${selectedCountry.dialCode}${nationalDigits}`, selectedCountry) : null),
    [nationalDigits, selectedCountry],
  )

  const showError = Boolean(touched && nationalDigits.length > 0 && validation && !validation.valid)
  const showValid = Boolean(nationalDigits.length > 0 && validation?.valid)

  function handleSelectCountry(country: CountryOption) {
    setSelectedCountry(country)
    setOpen(false)
    if (nationalDigits) {
      const trimmed = nationalDigits.slice(0, country.maxDigits)
      onChange(`${country.dialCode}${trimmed}`)
    }
    requestAnimationFrame(() => phoneInputRef.current?.focus())
  }

  function handlePhoneChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value
    if (!raw.trim()) {
      onChange('')
      return
    }

    // If user pasted an international number starting with '+', auto-detect country
    if (raw.trim().startsWith('+')) {
      const parsed = parsePhoneValue(raw, selectedCountry)
      setSelectedCountry(parsed.country)
      const capped = parsed.national.slice(0, parsed.country.maxDigits)
      onChange(capped ? `${parsed.country.dialCode}${capped}` : '')
      return
    }

    let digits = raw.replace(/\D/g, '')
    // Strip leading 0 for countries where national format starts with 0 (e.g. 0788... -> 788...)
    if (digits.startsWith('0') && selectedCountry.code !== 'IT' && selectedCountry.code !== 'CI') {
      digits = digits.replace(/^0+/, '')
    }
    // If user pasted country code without '+' (e.g. 250788123456)
    const dialDigits = selectedCountry.dialCode.slice(1)
    if (digits.startsWith(dialDigits) && digits.length > selectedCountry.maxDigits) {
      digits = digits.slice(dialDigits.length)
    }
    const capped = digits.slice(0, selectedCountry.maxDigits)
    onChange(capped ? `${selectedCountry.dialCode}${capped}` : '')
  }

  return (
    <div ref={containerRef} className={cn('relative flex flex-col gap-1', className)}>
      {/* Single horizontal row with 2 columns: [Flag + DialCode] | [Free phone input] */}
      <div
        className={cn(
          'flex h-10 w-full items-stretch overflow-hidden rounded-lg border bg-background transition-colors sm:h-9',
          showError
            ? 'border-rose-500 focus-within:ring-2 focus-within:ring-rose-500/20'
            : 'border-input focus-within:border-[#f07c42] focus-within:ring-2 focus-within:ring-[#f07c42]/20',
          disabled && 'cursor-not-allowed opacity-50',
        )}
      >
        {/* Column 1: Compact Flag + Country Code selector */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((prev) => !prev)}
          aria-label={`Select country code (${selectedCountry.name} ${selectedCountry.dialCode})`}
          aria-expanded={open}
          title={`${selectedCountry.name} (${selectedCountry.dialCode}) — click to change`}
          className="flex shrink-0 items-center gap-1 border-r border-input bg-muted/40 px-2 text-xs font-medium text-foreground transition-colors hover:bg-muted/80 focus-visible:bg-muted focus-visible:outline-none disabled:pointer-events-none cursor-pointer"
        >
          <span className="text-sm leading-none" aria-hidden="true">
            {selectedCountry.flag}
          </span>
          <span className="font-mono text-xs font-semibold tabular-nums">
            {selectedCountry.dialCode}
          </span>
        </button>

        {/* Column 2: Remaining national phone digits input */}
        <div className="relative flex flex-1 items-center">
          <input
            ref={phoneInputRef}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            aria-label={ariaLabel}
            required={required}
            disabled={disabled}
            value={formatNationalDisplay(nationalDigits)}
            onChange={handlePhoneChange}
            onBlur={() => setTouched(true)}
            placeholder={placeholder ?? selectedCountry.placeholder}
            className="h-full w-full bg-transparent px-3 pr-8 text-base text-foreground placeholder:text-muted-foreground focus:outline-none disabled:cursor-not-allowed sm:text-sm"
          />
          {showValid && (
            <Check
              className="pointer-events-none absolute right-2.5 size-4 text-emerald-500"
              aria-label="Valid phone number"
            />
          )}
        </div>
      </div>

      {/* Inline validation hint */}
      {showError && validation?.message && (
        <p className="text-[11px] font-medium text-rose-500">{validation.message}</p>
      )}

      {/* Searchable country dropdown */}
      {open && (
        <div
          className="absolute left-0 top-full z-50 mt-1.5 w-72 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              setOpen(false)
            }
          }}
        >
          <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
            <Search className="size-3.5 shrink-0 text-muted-foreground" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && filteredCountries.length > 0) {
                  e.preventDefault()
                  handleSelectCountry(filteredCountries[0])
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  setOpen(false)
                }
              }}
              placeholder="Search country or dial code…"
              className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
          </div>

          <div className="max-h-56 overflow-y-auto py-1">
            {filteredCountries.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                No country found for &ldquo;{search}&rdquo;
              </p>
            ) : (
              filteredCountries.map((country) => {
                const isSelected = country.code === selectedCountry.code
                return (
                  <button
                    key={country.code}
                    type="button"
                    onClick={() => handleSelectCountry(country)}
                    className={cn(
                      'flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs transition-colors hover:bg-muted/70 cursor-pointer',
                      isSelected && 'bg-[#f07c42]/10 font-semibold text-[#f07c42]',
                    )}
                  >
                    <span className="text-base leading-none">{country.flag}</span>
                    <span className="flex-1 truncate">{country.name}</span>
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {country.dialCode}
                    </span>
                    {isSelected && <Check className="size-3.5 shrink-0 text-[#f07c42]" />}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
