import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { customersApi, type CustomerRow } from '../../api/customers'
import { toApiError } from '../../api/errors'
import { Button } from '../../components/ui/Button'
import { ConfirmCheck } from '../../components/ui/ConfirmCheck'
import { TextAreaField } from '../../components/ui/fields'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/useToast'
import { removedMessage } from './customerForm'
import { invalidateCustomers } from './hooks'

export const REASON_MAX_LENGTH = 500

/**
 * Remove Customer (US4): the server deletes a customer with no history and archives the rest.
 * Needs a reason and an explicit confirmation tick.
 */
export function RemoveCustomerDialog({ customer, onClose, onRemoved }: { customer: CustomerRow; onClose: () => void; onRemoved?: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [reason, setReason] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const remove = useMutation({
    mutationFn: () => customersApi.remove(customer.id, { reason: reason.trim() }),
    onSuccess: async (result) => {
      await invalidateCustomers(queryClient)
      toast.success(removedMessage(customer.full_name, result))
      onRemoved?.()
      onClose()
    },
    onError: async (e) => {
      const apiError = toApiError(e)
      setError([...apiError.nonFieldErrors, ...Object.values(apiError.fieldErrors).flat()].join(' ') || apiError.message)
      // The customer may have been removed or changed elsewhere.
      await invalidateCustomers(queryClient)
    },
  })

  const ready = reason.trim().length > 0 && confirmed
  return (
    <Modal
      open
      title="Remove Customer"
      onClose={onClose}
      busy={remove.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={remove.isPending}>
            Cancel
          </Button>
          <Button variant="danger-confirm" busy={remove.isPending} disabled={!ready} onClick={() => remove.mutate()}>
            Remove customer
          </Button>
        </>
      }
    >
      <p className="mb-0">
        Removing <strong>{customer.full_name}</strong>.
      </p>
      <TextAreaField
        label="Reason for removal"
        name="reason"
        value={reason}
        onChange={setReason}
        placeholder="Required: e.g. duplicate record"
        maxLength={REASON_MAX_LENGTH}
        required
      />
      <ConfirmCheck label="Are you sure? Customers with no sales or orders are deleted permanently; others are hidden and can be restored." checked={confirmed} onChange={setConfirmed} />
      {error && (
        <div className="alert alert-danger ar-alert" role="alert">
          {error}
        </div>
      )}
    </Modal>
  )
}
