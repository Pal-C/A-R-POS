import type { FieldErrors } from '../../api/errors'
import type { CustomerListItem, CustomerRemoveResult, CustomerRow, CustomerWrite } from '../../api/customers'

/** The fields the Add/Edit Customer dialog edits (specs/008-customer-ui/data-model.md). */
export interface CustomerFormValues {
  full_name: string
  phone_number: string
  address: string
}

export type CustomerFormFields = Pick<CustomerWrite, 'full_name' | 'phone_number' | 'address'>

export function initialValues(customer?: Pick<CustomerRow, 'full_name' | 'phone_number' | 'address'>): CustomerFormValues {
  return {
    full_name: customer?.full_name ?? '',
    phone_number: customer?.phone_number ?? '',
    address: customer?.address ?? '',
  }
}

/** Client-side checks; the server re-validates everything (contact number characters included). */
export function validate(values: CustomerFormValues): FieldErrors {
  return values.full_name.trim() ? {} : { full_name: ['Enter the customer name.'] }
}

export function toWriteBody(values: CustomerFormValues): CustomerFormFields {
  return {
    full_name: values.full_name.trim(),
    phone_number: values.phone_number.trim(),
    address: values.address.trim(),
  }
}

/** Only the fields that differ from the saved customer; email and notes are never sent (FR-012). */
export function changedFields(customer: CustomerFormValues, values: CustomerFormValues): Partial<CustomerFormFields> {
  const before = toWriteBody(customer)
  const after = toWriteBody(values)
  const changes: Partial<CustomerFormFields> = {}
  for (const key of Object.keys(after) as (keyof CustomerFormFields)[]) {
    if (after[key] !== before[key]) changes[key] = after[key]
  }
  return changes
}

/** Warning appended to the success message when other active customers share the number (FR-013). */
export function duplicatePhoneNote(matches: Pick<CustomerListItem, 'full_name'>[]): string {
  if (matches.length === 0) return ''
  const names = matches.map((m) => m.full_name)
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
  return ` This contact number is also used by ${list}.`
}

/** Success message for Remove; the server decides whether the customer was deleted or archived. */
export function removedMessage(name: string, result: Pick<CustomerRemoveResult, 'outcome'>): string {
  return result.outcome === 'DELETED'
    ? `${name} was permanently deleted.`
    : `${name} was removed. Their sales and orders were kept, and they can be restored from the Removed filter.`
}
