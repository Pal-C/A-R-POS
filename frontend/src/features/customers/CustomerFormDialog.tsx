import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { customersApi, type CustomerRow, type CustomerWriteResult } from '../../api/customers'
import { toApiError, type FieldErrors } from '../../api/errors'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/fields'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/useToast'
import { changedFields, duplicatePhoneNote, initialValues, toWriteBody, validate, type CustomerFormValues } from './customerForm'
import { invalidateCustomers } from './hooks'

/** Add Customer, or Edit Customer when `customer` is given (US2, US3). */
export function CustomerFormDialog({ customer, onClose }: { customer?: CustomerRow; onClose: () => void }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const isEdit = !!customer
  const [values, setValues] = useState<CustomerFormValues>(() => initialValues(customer))
  const [errors, setErrors] = useState<FieldErrors>({})
  const [alert, setAlert] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: (): Promise<CustomerWriteResult | null> => {
      if (!customer) return customersApi.create(toWriteBody(values))
      const changes = changedFields(initialValues(customer), values)
      return Object.keys(changes).length ? customersApi.update(customer.id, changes) : Promise.resolve(null)
    },
    onSuccess: async (result) => {
      if (result) {
        await invalidateCustomers(queryClient)
        const verb = isEdit ? 'updated' : 'added'
        toast.success(`${result.full_name} was ${verb}.${duplicatePhoneNote(result.duplicate_phone_customers)}`)
      }
      onClose()
    },
    onError: (e) => {
      const apiError = toApiError(e)
      setErrors(apiError.fieldErrors)
      const known = ['full_name', 'phone_number', 'address']
      const other = Object.entries(apiError.fieldErrors)
        .filter(([field]) => !known.includes(field))
        .flatMap(([, messages]) => messages)
      const messages = [...apiError.nonFieldErrors, ...other]
      setAlert(messages.length ? messages.join(' ') : apiError.kind === 'validation' ? null : apiError.message)
    },
  })

  const set = (field: keyof CustomerFormValues) => (value: string) => setValues((v) => ({ ...v, [field]: value }))

  const submit = (event: FormEvent | KeyboardEvent) => {
    event.preventDefault()
    if (save.isPending) return
    const clientErrors = validate(values)
    setErrors(clientErrors)
    setAlert(null)
    if (Object.keys(clientErrors).length === 0) save.mutate()
  }

  const formId = isEdit ? 'edit-customer-form' : 'add-customer-form'
  return (
    <Modal
      open
      title={isEdit ? 'Edit Customer' : 'Add Customer'}
      onClose={onClose}
      busy={save.isPending}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} busy={save.isPending}>
            {isEdit ? 'Save changes' : 'Create customer'}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={submit}
        // Enter in any field submits, even though the submit button sits in the modal footer (FR-021).
        onKeyDown={(event) => {
          if (event.key === 'Enter' && event.target instanceof HTMLInputElement) submit(event)
        }}
        noValidate
        className="ar-form-grid"
      >
        <TextField label="Customer Name" name="full_name" value={values.full_name} onChange={set('full_name')} error={errors.full_name} placeholder="Customer name" required maxLength={150} autoComplete="off" />
        <TextField label="Contact #" name="phone_number" type="tel" inputMode="tel" value={values.phone_number} onChange={set('phone_number')} error={errors.phone_number} placeholder="09XX XXX XXXX" maxLength={30} autoComplete="off" />
        <TextField label="Address (optional)" name="address" value={values.address} onChange={set('address')} error={errors.address} placeholder="e.g. Cebu City" className="ar-form-grid__wide" autoComplete="off" />
      </form>
      {alert && (
        <div className="alert alert-danger ar-alert" role="alert">
          {alert}
        </div>
      )}
    </Modal>
  )
}
