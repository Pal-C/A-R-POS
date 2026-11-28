import { changedFields, duplicatePhoneNote, initialValues, toWriteBody, validate } from './customerForm'

describe('customerForm', () => {
  it('starts empty for Add and prefilled for Edit', () => {
    expect(initialValues()).toEqual({ full_name: '', phone_number: '', address: '' })
    expect(initialValues({ full_name: 'Mia', phone_number: '0997', address: 'Lahug' })).toEqual({ full_name: 'Mia', phone_number: '0997', address: 'Lahug' })
  })

  it('requires a non-blank name; contact and address are optional', () => {
    expect(validate({ full_name: '   ', phone_number: '', address: '' })).toEqual({ full_name: ['Enter the customer name.'] })
    expect(validate({ full_name: 'Mia', phone_number: '', address: '' })).toEqual({})
  })

  it('trims what it sends', () => {
    expect(toWriteBody({ full_name: ' Mia ', phone_number: ' 0997 ', address: ' Lahug ' })).toEqual({ full_name: 'Mia', phone_number: '0997', address: 'Lahug' })
  })

  it('sends only changed fields', () => {
    const saved = { full_name: 'Mia', phone_number: '0997', address: 'Lahug' }
    expect(changedFields(saved, { ...saved, address: 'IT Park' })).toEqual({ address: 'IT Park' })
    expect(changedFields(saved, { ...saved, full_name: ' Mia ' })).toEqual({})
  })

  it('names customers sharing the contact number', () => {
    expect(duplicatePhoneNote([])).toBe('')
    expect(duplicatePhoneNote([{ full_name: 'Mia' }])).toBe(' This contact number is also used by Mia.')
    expect(duplicatePhoneNote([{ full_name: 'Mia' }, { full_name: 'Ana' }, { full_name: 'Ben' }])).toBe(' This contact number is also used by Mia, Ana and Ben.')
  })
})
