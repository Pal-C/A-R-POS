import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { customersApi, type CustomerRow } from '../../api/customers'
import { toApiError } from '../../api/errors'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/useToast'
import { invalidateCustomers } from './hooks'

/** Restores a removed (archived) customer (US5). */
export function RestoreCustomerDialog({ customer, onClose }: { customer: CustomerRow; onClose: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const [error, setError] = useState<string | null>(null)

  const restore = useMutation({
    mutationFn: () => customersApi.reactivate(customer.id),
    onSuccess: async () => {
      await invalidateCustomers(queryClient)
      toast.success(`${customer.full_name} was restored.`)
      onClose()
    },
    onError: async (e) => {
      const apiError = toApiError(e)
      setError(apiError.nonFieldErrors.join(' ') || apiError.message)
      // The customer may have been restored or deleted elsewhere.
      await invalidateCustomers(queryClient)
    },
  })

  return (
    <Modal
      open
      title="Restore Customer"
      onClose={onClose}
      busy={restore.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={restore.isPending}>
            Cancel
          </Button>
          <Button busy={restore.isPending} onClick={() => restore.mutate()}>
            Restore customer
          </Button>
        </>
      }
    >
      <p className="mb-0">
        Restore <strong>{customer.full_name}</strong>? They will appear in the customer list and pickers again.
      </p>
      {error && (
        <div className="alert alert-danger ar-alert" role="alert">
          {error}
        </div>
      )}
    </Modal>
  )
}
