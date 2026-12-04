import * as Select from '@radix-ui/react-select';
import {Check,ChevronDown,ChevronUp} from 'lucide-react';

type Choice = {value:string; label:string};
type DropdownProps = {
  value:string;
  options:Choice[];
  onChange:(value:string)=>void;
  label?:string;
  id?:string;
  placeholder?:string;
  clearLabel?:string;
  disabled?:boolean;
};

export function Dropdown({value,options,onChange,label,id,placeholder,clearLabel,disabled}:DropdownProps) {
  const selected=options.find(option=>option.value===value);
  return <Select.Root value={selected?'choice:'+value:''} disabled={disabled}
    onValueChange={choice=>onChange(choice.slice('choice:'.length))}>
    <Select.Trigger className="dropdown-trigger" id={id} aria-label={label} title={selected?.label}>
      <span className="dropdown-value"><Select.Value placeholder={placeholder}/></span>
      <Select.Icon asChild><ChevronDown aria-hidden="true" size={15}/></Select.Icon>
    </Select.Trigger>
    <Select.Portal>
      <Select.Content className="dropdown-menu" position="popper" sideOffset={5} align="start" collisionPadding={12}>
        <Select.ScrollUpButton className="dropdown-scroll"><ChevronUp size={15} aria-hidden="true"/></Select.ScrollUpButton>
        <Select.Viewport className="dropdown-options">
          {options.map(option=><Select.Item className="dropdown-option" key={option.value} value={'choice:'+option.value}>
            <Select.ItemText>{option.label}</Select.ItemText>
            <Select.ItemIndicator className="dropdown-check"><Check size={16} aria-hidden="true"/></Select.ItemIndicator>
          </Select.Item>)}
          {clearLabel&&selected&&<>
            <Select.Separator className="dropdown-divider"/>
            <Select.Item className="dropdown-option dropdown-clear" value="choice:"><Select.ItemText>{clearLabel}</Select.ItemText></Select.Item>
          </>}
        </Select.Viewport>
        <Select.ScrollDownButton className="dropdown-scroll"><ChevronDown size={15} aria-hidden="true"/></Select.ScrollDownButton>
      </Select.Content>
    </Select.Portal>
  </Select.Root>;
}
