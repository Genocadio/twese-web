"use client"
// PhoneInput with country selection and international support
import React, { useState, useRef, useCallback } from 'react'

// Country data with codes and names
const COUNTRIES = [
  { code: 'RW', name: 'Rwanda', dialCode: '+250' },
  { code: 'US', name: 'United States', dialCode: '+1' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44' },
  { code: 'FR', name: 'France', dialCode: '+33' },
  { code: 'DE', name: 'Germany', dialCode: '+49' },
  { code: 'KE', name: 'Kenya', dialCode: '+254' },
  { code: 'UG', name: 'Uganda', dialCode: '+256' },
  { code: 'TZ', name: 'Tanzania', dialCode: '+255' },
  { code: 'BW', name: 'Botswana', dialCode: '+267' },
  { code: 'ZA', name: 'South Africa', dialCode: '+27' },
]

export function PhoneInputWithCountry({
  value,
  onChange,
  placeholder = 'Phone number',
  required = false,
  disabled = false,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  required?: boolean
  disabled?: boolean
}) {
  const [selectedCountry, setSelectedCountry] = useState<{ code: string; name: string; dialCode: string }>({
    code: 'RW',
    name: 'Rwanda',
    dialCode: '+250',
  })
  const [showCountryDropdown, setShowCountryDropdown] = useState(false)
  const [filter, setFilter] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  // Filter countries based on search
  const filteredCountries = COUNTRIES.filter(c =>
    c.name.toLowerCase().includes(filter.toLowerCase()) || c.code.toLowerCase().includes(filter.toLowerCase())
  )

  const handleCountrySelect = (country: typeof COUNTRIES[number]) => {
    setSelectedCountry(country)
    setShowCountryDropdown(false)
    // Format: +250123456788
    const digitsOnly = inputRef.current?.value.replace(/\D/g, '') || ''
    onChange(`${country.dialCode}${digitsOnly}`)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    onChange(value)
    // Auto-filter countries based on input
    if (value.trim()) {
      setFilter(value)
      setShowCountryDropdown(true)
    } else {
      setFilter('')
      setShowCountryDropdown(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setShowCountryDropdown(false)
    }
  }

  return (
    <div className="relative">
      <input
        ref={inputRef}
        type="tel"
        value={value}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        className="w-full rounded-lg border border-border px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#f07c42] disabled:cursor-not-allowed disabled:opacity-50 sm:h-9 sm:text-sm"
      />
      
      {showCountryDropdown && (
        <div className="absolute right-0 top-full w-40 rounded-lg border border-border bg-background shadow-md z-50 max-h-64 overflow-y-auto">
          <div className="p-2 text-xs text-muted-foreground">Select country</div>
          <div className="max-h-64 overflow-y-auto">
            {filteredCountries.map((country) => (
              <div
                key={country.code}
                className="flex items-center gap-2 px-2 py-1 hover:bg-muted/50 cursor-pointer {selectedCountry.code === country.code ? 'bg-primary/20 text-primary' : ''}"
                onClick={() => handleCountrySelect(country)}
              >
                <span className="text-xs font-medium">{country.dialCode}</span>
                <span className="text-xs text-muted-foreground">{country.name}</span>
              </div>
            ))
          </div>
        </div>
      )}
    </div>
  )
}
