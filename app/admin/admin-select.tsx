'use client'

import { Select } from '@base-ui/react/select'
import { Check, ChevronDown } from 'lucide-react'

type AdminSelectProps<Value extends string> = Pick<
  Select.Root.Props<Value>,
  'defaultValue' | 'name' | 'onValueChange' | 'required' | 'value'
> & {
  id?: string
  'aria-label'?: string
  options: ReadonlyArray<{ value: Value; label: string }>
}

export function AdminSelect<Value extends string>({
  id,
  'aria-label': label,
  options,
  ...props
}: AdminSelectProps<Value>) {
  return (
    <Select.Root<Value> items={options} {...props}>
      <Select.Trigger aria-label={label} className="admin-select-trigger" id={id}>
        <Select.Value className="admin-select-value" placeholder="선택" />
        <Select.Icon className="admin-select-icon"><ChevronDown size={16} /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner alignItemWithTrigger={false} className="admin-select-positioner" sideOffset={6}>
          <Select.Popup className="admin-select-popup">
            <Select.List>
              {options.map(({ label, value }) => (
                <Select.Item className="admin-select-option" key={value} value={value}>
                  <Select.ItemText>{label}</Select.ItemText>
                  <Select.ItemIndicator><Check size={15} aria-hidden="true" /></Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  )
}
