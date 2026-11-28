import { Calendar } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/fields'
import { cx } from '../../lib/cx'
import { formatPeriodLabel, isIsoDate, presets, validatePeriod } from './period'

export interface PeriodPickerProps {
  from: string
  to: string
  today: string
  onApply: (from: string, to: string) => void
}

/**
 * The date-range button with a popover of quick choices and a custom range
 * (FR-004). A quick choice applies at once; a custom range applies with Apply.
 */
export function PeriodPicker({ from, to, today, onApply }: PeriodPickerProps) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState({ from, to })
  const [error, setError] = useState<string | null>(null)
  const panelId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const close = (restoreFocus: boolean) => {
    setOpen(false)
    if (restoreFocus) buttonRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const onDocumentClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDocumentClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocumentClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const toggle = () => {
    if (!open) {
      setDraft({ from, to })
      setError(null)
    }
    setOpen((v) => !v)
  }

  const apply = (next: { from: string; to: string }) => {
    if (!isIsoDate(next.from) || !isIsoDate(next.to)) {
      setError('Enter a start and an end date.')
      return
    }
    // Grouping limits are checked by the page, which can suggest another view.
    const problem = validatePeriod({ ...next, group: 'year' })
    if (problem) {
      setError(problem.message)
      return
    }
    onApply(next.from, next.to)
    close(true)
  }

  return (
    <div className="ar-period" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="btn ar-btn ar-btn--secondary ar-period__button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Period: ${formatPeriodLabel(from, to)}. Change period`}
        onClick={toggle}
      >
        <Calendar size={18} aria-hidden="true" />
        <span>{formatPeriodLabel(from, to)}</span>
      </button>
      {open && (
        <div id={panelId} className="ar-period__panel" role="group" aria-label="Choose period">
          <ul className="ar-period__presets">
            {presets(today).map((preset) => {
              const selected = preset.from === from && preset.to === to
              return (
                <li key={preset.label}>
                  <button
                    type="button"
                    className={cx('ar-period__preset', selected && 'ar-period__preset--selected')}
                    aria-pressed={selected}
                    onClick={() => apply(preset)}
                  >
                    {preset.label}
                  </button>
                </li>
              )
            })}
          </ul>
          <form
            className="ar-period__custom"
            onSubmit={(event) => {
              event.preventDefault()
              apply(draft)
            }}
          >
            <TextField type="date" label="Start date" name="period-from" value={draft.from} onChange={(value) => setDraft((d) => ({ ...d, from: value }))} />
            <TextField
              type="date"
              label="End date"
              name="period-to"
              value={draft.to}
              onChange={(value) => setDraft((d) => ({ ...d, to: value }))}
              error={error ? [error] : undefined}
            />
            <div className="ar-period__actions">
              <Button variant="ghost" size="sm" onClick={() => close(true)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">
                Apply
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
