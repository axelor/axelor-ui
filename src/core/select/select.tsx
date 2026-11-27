import {
  FloatingFocusManager,
  FloatingPortal,
  autoUpdate,
  flip,
  offset,
  size,
  useDismiss,
  useFloating,
  useId,
  useInteractions,
  useListNavigation,
  useRole,
} from "@floating-ui/react";
import {
  JSX,
  ReactElement,
  RefObject,
  forwardRef,
  startTransition,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";

import { MaterialIcon } from "../../icons/material-icon";
import { Badge } from "../badge";
import { Button } from "../button";
import { clsx } from "../clsx";
import { useControlled, useRefs } from "../hooks";
import { findDataProp, makeTestId } from "../system/utils";

import styles from "./select.module.scss";

export type SelectValue<Type, Multiple extends boolean> =
  | (Multiple extends true ? Type[] : Type)
  | null
  | undefined;

export type SelectIcon = {
  key?: string | number;
  icon: React.ReactNode;
  title?: string;
  htmlProps?: React.HTMLAttributes<HTMLElement> & { color?: never };
  onClick?: React.MouseEventHandler<HTMLElement>;
};

export type SelectRefHandler = {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
};

export interface SelectOptionProps<Type> {
  option: Type;
  active?: boolean;
}

export interface SelectCustomOption {
  key: string | number;
  title: React.ReactNode;
  disabled?: boolean;
  onClick?: React.MouseEventHandler<HTMLElement>;
}

export interface SelectProps<Type, Multiple extends boolean> {
  id?: string;
  className?: string;
  placeholder?: string;
  options: Type[];
  autoFocus?: boolean;
  autoComplete?: boolean;
  multiple?: Multiple;
  value?: SelectValue<Type, Multiple>;
  defaultValue?: SelectValue<Type, Multiple>;
  open?: boolean;
  openOnFocus?: boolean | number;
  clearOnBlur?: boolean;
  clearOnEscape?: boolean;
  removeOnBackspace?: boolean;
  removeOnDelete?: boolean;
  closeOnSelect?: boolean;
  toggleIcon?: SelectIcon | false;
  clearIcon?: SelectIcon | false;
  icons?: SelectIcon[];
  required?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  customOptions?: SelectCustomOption[];
  menuOptions?: {
    offset?: number;
    padding?: number;
    maxWidth?: number;
    maxHeight?: number;
  };
  inputStartAdornment?: ReactElement;
  inputEndAdornment?: ReactElement;
  selectRef?: RefObject<SelectRefHandler | null>;
  onChange?: (value: SelectValue<Type, Multiple>) => void;
  onOpen?: () => void;
  onClose?: () => void;
  onInputChange?: (value: string) => void;
  selectOnFocus?: boolean;
  optionKey: (option: Type) => string | number;
  optionLabel: (option: Type) => string;
  optionEqual?: (option: Type, value: Type) => boolean;
  optionMatch?: (option: Type, text: string) => boolean;
  renderOption?: (props: SelectOptionProps<Type>) => JSX.Element | null;
  renderValue?: (props: SelectOptionProps<Type>) => JSX.Element | null;
}

function isEmpty(value: unknown) {
  return (
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim().length === 0) ||
    (Array.isArray(value) && value.length === 0)
  );
}

export const Select = forwardRef(function Select<
  Type,
  Multiple extends boolean,
>(props: SelectProps<Type, Multiple>, ref: React.ForwardedRef<HTMLDivElement>) {
  const {
    id,
    placeholder,
    autoFocus,
    autoComplete = true,
    multiple,
    className,
    options,
    customOptions,
    icons = [],
    required,
    readOnly,
    disabled,
    invalid,
    openOnFocus,
    clearOnBlur,
    clearOnEscape,
    removeOnBackspace = true,
    removeOnDelete = true,
    closeOnSelect = true,
    selectRef,
    menuOptions,
    optionKey,
    optionLabel,
    optionEqual: isOptionEqual,
    optionMatch,
    onOpen,
    onClose,
    onChange,
    onInputChange,
    selectOnFocus,
    renderOption,
    renderValue,
    inputStartAdornment,
    inputEndAdornment,
  } = props;

  const testId = findDataProp(props, "data-testid");

  const [value, setValue] = useControlled({
    name: "Select",
    prop: "value",
    state: props.value,
    defaultState: props.defaultValue,
  });

  const [open, setOpen] = useControlled({
    name: "Select",
    prop: "open",
    state: props.open,
  });

  const getInputText = useCallback(
    (val: SelectValue<Type, Multiple>) =>
      multiple || isEmpty(val) ? "" : optionLabel(val as Type),
    [multiple, optionLabel],
  );

  const [inputValue, setInputValue] = useState(() => getInputText(value));
  const [searchValue, setSearchValue] = useState("");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const valueRef = useRef<SelectValue<Type, Multiple>>(value);

  const optionEqual = useCallback(
    (a: Type, b: Type) =>
      isOptionEqual?.(a, b) ?? (a === b || optionKey(a) === optionKey(b)),
    [isOptionEqual, optionKey],
  );

  const resetInput = useCallback(() => {
    setInputValue(getInputText(value));
    setSearchValue("");
    onInputChange?.("");
  }, [getInputText, onInputChange, value]);

  useEffect(() => {
    if (valueRef.current !== value) {
      resetInput();
      valueRef.current = value;
    }
  }, [resetInput, value]);

  const searchOptions = useCallback(
    (option: Type, text: string) =>
      optionLabel(option).toLowerCase().startsWith(text.toLowerCase()),
    [optionLabel],
  );

  const items = useMemo(() => {
    const matches = optionMatch ?? searchOptions;
    return options.filter((option) => matches(option, searchValue));
  }, [optionMatch, options, searchOptions, searchValue]);

  const selectedIndex = useMemo(() => {
    const item = value as Type | null;
    if (!open || multiple || !item) return null;
    const index = items.findIndex((x) => optionEqual(x, item));
    return index < 0 ? null : index;
  }, [items, multiple, open, optionEqual, value]);

  const handleOpen = useCallback(() => {
    if (open || disabled || readOnly) return;
    setOpen(true);
    onOpen?.();
  }, [disabled, onOpen, open, readOnly, setOpen]);

  const handleClose = useCallback(() => {
    if (open) {
      setOpen(false);
      onClose?.();
    }
  }, [onClose, open, setOpen]);

  useEffect(() => {
    if (open) {
      onOpen?.();
    } else {
      onClose?.();
    }
  }, [onClose, onOpen, open]);

  const { refs, floatingStyles, context } = useFloating<HTMLDivElement>({
    open,
    onOpenChange: setOpen,
    whileElementsMounted: autoUpdate,
    placement: "bottom-start",
    strategy: "fixed",
    middleware: [
      offset(menuOptions?.offset ?? 6),
      flip({ padding: menuOptions?.padding ?? 10 }),
      size({
        apply({ rects, availableHeight, elements }) {
          const height = menuOptions?.maxHeight ?? availableHeight;
          const minWidth = rects.reference.width;
          const maxHeight = Math.min(350, height);
          const maxWidth = menuOptions?.maxWidth ?? minWidth;
          elements.floating.style.minWidth = `${minWidth}px`;
          elements.floating.style.maxWidth = `${maxWidth}px`;
          elements.floating.style.maxHeight = `${maxHeight}px`;
        },
        padding: 10,
      }),
    ],
  });

  const role = useRole(context, { role: "listbox" });
  const dismiss = useDismiss(context);
  const listRef = useRef<Array<HTMLElement | null>>([]);
  const listNav = useListNavigation(context, {
    listRef,
    activeIndex,
    // moves the active item to a non-null index whenever the list opens or
    // changes (-1 means none), so give it the current value only when opened
    // without a search; otherwise the item activated while typing is dropped
    selectedIndex: searchValue ? null : selectedIndex,
    onNavigate: setActiveIndex,
    virtual: true,
    loop: true,
  });

  const { getReferenceProps, getFloatingProps, getItemProps } = useInteractions(
    [role, dismiss, listNav],
  );

  const acceptOption = useCallback(
    (value: SelectValue<Type, Multiple>, option: Type) => {
      const selected = [value].flat().filter(Boolean) as Type[];
      const found = selected.find((item) => optionEqual(item, option));
      if (found) {
        return value;
      }
      const selection = multiple ? [...selected, option] : option;
      return selection as SelectValue<Type, Multiple>;
    },
    [multiple, optionEqual],
  );

  const updateValue = useCallback(
    (option: Type | null, shouldCloseOnSelect = true) => {
      const next = option ? acceptOption(value, option) : null;
      const text = multiple ? "" : option ? optionLabel(option) : "";

      setActiveIndex(null);
      setInputValue(text);
      setSearchValue("");

      if (closeOnSelect && shouldCloseOnSelect) {
        handleClose();
      }

      // Input is usually already focused here, so `.focus()` fires no event
      // and `handleFocus` never runs; trigger selection directly instead.
      inputRef.current?.focus();
      if (selectOnFocus) {
        selectInputDeferred();
      }

      if (next !== value) {
        setValue(next);
        onChange?.(next);
      }
    },
    // selectInputDeferred: declared later but stable (empty deps), omitted
    // here to avoid a use-before-declaration reference.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      acceptOption,
      closeOnSelect,
      handleClose,
      multiple,
      onChange,
      optionLabel,
      selectOnFocus,
      setValue,
      value,
    ],
  );

  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const text = event.target.value;
      setInputValue(text);
      setSearchValue(text);
      onInputChange?.(text);
      if (text) {
        handleOpen();
        setActiveIndex(0);
      } else if (!multiple) {
        updateValue(null, false);
      }
    },
    [handleOpen, multiple, onInputChange, updateValue],
  );

  const handleRootKeyDownOpen = useCallback(
    (event: React.KeyboardEvent<HTMLElement>, isTargetRoot?: boolean) => {
      if (
        event.key === "ArrowUp" ||
        event.key === "ArrowDown" ||
        (isTargetRoot && event.key === " ")
      ) {
        event.preventDefault();
        handleOpen();
        return true;
      }
      return false;
    },
    [handleOpen],
  );

  const handleRootKeyDownInput = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      if (event.key === "Escape" && clearOnEscape) {
        handleClose();
        resetInput();
        return;
      }

      // delete the last item from the selection
      if (multiple && event.key === "Backspace") {
        if (inputValue) return;
        if (Array.isArray(value)) {
          const values = value.slice(0, -1);
          const next = values.length
            ? (values as SelectValue<Type, Multiple>)
            : null;
          setValue(next);
          onChange?.(next);
        }
      }
    },
    [
      clearOnEscape,
      handleClose,
      inputValue,
      multiple,
      onChange,
      resetInput,
      setValue,
      value,
    ],
  );

  const handleRootKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      const isTargetRoot = event.target === event.currentTarget;

      if (!open && handleRootKeyDownOpen(event, isTargetRoot)) return;

      if (open && event.key === "Tab") {
        startTransition(() => {
          handleClose();
          if (clearOnBlur) resetInput();
        });
        return;
      }

      if (event.key === "Enter" && activeIndex !== null) {
        event.preventDefault();
        const option = items[activeIndex];
        if (option) {
          updateValue(option);
        } else {
          // custom option, unless disabled
          const custom = customOptions?.[activeIndex - items.length];
          const activeRef = listRef.current[activeIndex];
          if (activeRef && !custom?.disabled) {
            handleClose();
            activeRef.click();
          }
        }
        return;
      }

      if (
        ((!multiple && event.key === "Backspace" && removeOnBackspace) ||
          (event.key === "Delete" && removeOnDelete)) &&
        !isEmpty(value) &&
        (!multiple || !inputValue)
      ) {
        event.preventDefault();
        setValue(null);
        onChange?.(null);
        return;
      }

      if (autoComplete || !isTargetRoot) {
        handleRootKeyDownInput(event);
      }
    },
    [
      activeIndex,
      autoComplete,
      clearOnBlur,
      customOptions,
      handleClose,
      handleRootKeyDownInput,
      handleRootKeyDownOpen,
      inputValue,
      items,
      multiple,
      onChange,
      open,
      removeOnBackspace,
      removeOnDelete,
      resetInput,
      setValue,
      updateValue,
      value,
    ],
  );

  const rootRef = useRefs(ref, refs.setReference);
  const inputRef = useRef<HTMLInputElement>(null);
  const selectOnFocusFrameRef = useRef(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  const [focusOnTab, setFocusOnTab] = useState(false);
  const [focusOnce, setFocusOnce] = useState(true);
  const [focusNow, setFocusNow] = useState(false);

  useEffect(() => {
    return () => cancelAnimationFrame(selectOnFocusFrameRef.current);
  }, []);

  // Deferred a frame: WebKit applies its native caret placement after our
  // listeners run, silently overriding a synchronous `.select()` call.
  const selectInputDeferred = useCallback(() => {
    cancelAnimationFrame(selectOnFocusFrameRef.current);
    selectOnFocusFrameRef.current = requestAnimationFrame(() => {
      if (document.activeElement === inputRef.current) {
        inputRef.current?.select();
      }
    });
  }, []);

  const handleToggleClick = useCallback(() => {
    if (readOnly || disabled) return;
    if (open) {
      handleClose();
    } else {
      handleOpen();
    }
  }, [disabled, handleClose, handleOpen, open, readOnly]);

  const handleRootClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (disabled || event.isDefaultPrevented()) return;
      if (inputRef.current) inputRef.current.focus();
      if (openOnFocus) {
        setFocusOnce(false);
        setFocusNow(false);
      }
      if (readOnly) return;
      if (
        event.target === event.currentTarget ||
        event.target === inputRef.current ||
        event.target === contentRef.current ||
        contentRef.current?.contains(event.target as Node)
      ) {
        // keep open if input text is set
        if (autoComplete && inputRef.current?.value) {
          handleOpen();
        } else {
          handleToggleClick();
        }
      }
    },
    [
      autoComplete,
      disabled,
      handleOpen,
      handleToggleClick,
      openOnFocus,
      readOnly,
    ],
  );

  const hasOptions = options.length + (customOptions?.length ?? 0) > 0;
  const hasDropdownOpen = open && hasOptions;

  const focusDelay = useMemo(
    () => (typeof openOnFocus === "number" ? openOnFocus : 300),
    [openOnFocus],
  );

  const handleBlur = useCallback(() => {
    setFocusNow(false);
    setFocusOnTab(Boolean(openOnFocus));
    if (clearOnBlur && !open) {
      resetInput();
    }
  }, [clearOnBlur, open, openOnFocus, resetInput]);

  const handleFocus = useCallback(() => {
    if (openOnFocus && focusOnce) {
      setFocusNow(true);
    }
    if (selectOnFocus) {
      selectInputDeferred();
    }
  }, [focusOnce, openOnFocus, selectOnFocus, selectInputDeferred]);

  const handleRootKeyUp = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === "Tab" && focusOnTab) {
        setFocusOnTab(false);
        setFocusNow(true);
      }
    },
    [focusOnTab],
  );

  useEffect(() => {
    if (focusNow) {
      const timer = setTimeout(() => {
        setFocusOnce(false);
        setFocusNow(false);
        handleOpen();
      }, focusDelay);
      return () => {
        clearTimeout(timer);
      };
    }
  }, [focusDelay, focusNow, handleOpen]);

  const handleClearClick = useCallback(() => {
    if (readOnly || disabled) return;
    updateValue(null);
  }, [disabled, readOnly, updateValue]);

  const toggleIcon = useMemo(() => {
    if (props.toggleIcon === false) return false;
    return {
      icon: (
        <MaterialIcon
          icon={hasDropdownOpen ? "arrow_drop_up" : "arrow_drop_down"}
        />
      ),
      onClick: handleToggleClick,
      ...props.toggleIcon,
    };
  }, [props.toggleIcon, hasDropdownOpen, handleToggleClick]);

  const clearIcon = useMemo(() => {
    if (props.clearIcon === false) return false;
    return {
      icon: <MaterialIcon icon="close" fontSize="1rem" />,
      onClick: handleClearClick,
      ...props.clearIcon,
    };
  }, [props.clearIcon, handleClearClick]);

  const canClear =
    clearIcon &&
    [value].flat().filter(Boolean).length > 0 &&
    !readOnly &&
    !disabled;

  const notValid = useMemo(() => {
    if (invalid) return true;
    if (value) return false;
    if (required) return true;
    return false;
  }, [required, invalid, value]);

  const renderMultiple = useCallback(() => {
    const items = value as Type[] | null;
    return items?.map((item) => {
      const key = optionKey(item);
      return (
        <div
          key={key}
          className={styles.tag}
          data-testid={makeTestId(testId, "tag", key)}
        >
          {!!renderValue && renderValue({ option: item })}
          {!!renderValue || (
            <Badge bg="secondary" key={key} className={styles.badge}>
              {optionLabel(item)}
            </Badge>
          )}
        </div>
      );
    });
  }, [optionKey, optionLabel, renderValue, value, testId]);

  useImperativeHandle(
    selectRef,
    () => ({
      isOpen: () => Boolean(open),
      open: handleOpen,
      close: handleClose,
    }),
    [open, handleOpen, handleClose],
  );

  /* eslint-disable react-hooks/refs -- rootRef is a forwarded ref passed to
   * getReferenceProps for floating-ui positioning; it must remain a ref, not
   * state, because floating-ui owns the ref merging internally. */
  const referenceProps = !readOnly
    ? getReferenceProps({
        ref: rootRef,
        tabIndex: autoComplete || disabled ? undefined : 0,
        onClick: handleRootClick,
        onKeyDown: handleRootKeyDown,
        onKeyUp: handleRootKeyUp,
        onFocus: autoComplete ? undefined : handleFocus,
        onBlur: autoComplete ? undefined : handleBlur,
      })
    : undefined;
  /* eslint-enable react-hooks/refs */

  const activeDescendant = autoComplete
    ? (referenceProps?.["aria-activedescendant"] as string | undefined)
    : undefined;

  const renderSelector = useCallback(() => {
    const shouldShowEmptyBox = readOnly && isEmpty(value);
    if (autoComplete || shouldShowEmptyBox) {
      return (
        <input
          id={id}
          ref={inputRef}
          type="text"
          autoComplete="off"
          autoFocus={autoFocus}
          className={styles.input}
          value={inputValue ?? ""}
          readOnly={readOnly || disabled}
          disabled={disabled}
          placeholder={
            inputValue || (multiple && !isEmpty(value))
              ? undefined
              : placeholder
          }
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-haspopup="listbox"
          aria-activedescendant={activeDescendant}
          aria-invalid={notValid ? true : undefined}
          data-testid={makeTestId(testId, "input")}
          {...(!readOnly && {
            onChange: handleInputChange,
            onFocus: handleFocus,
            onBlur: handleBlur,
          })}
        />
      );
    }
    if (multiple) return null;
    if (value) {
      return (
        <div className={styles.value} data-testid={makeTestId(testId, "value")}>
          {!!renderValue && renderValue({ option: value as Type })}
          {!!renderValue || optionLabel(value as Type)}
        </div>
      );
    }
    if (placeholder) {
      return (
        <span
          className={styles.placeholder}
          data-testid={makeTestId(testId, "placeholder")}
        >
          {placeholder}
        </span>
      );
    }
    return null;
  }, [
    activeDescendant,
    autoComplete,
    multiple,
    value,
    placeholder,
    id,
    autoFocus,
    inputValue,
    readOnly,
    disabled,
    handleInputChange,
    handleFocus,
    handleBlur,
    renderValue,
    optionLabel,
    testId,
    listboxId,
    notValid,
    open,
  ]);
  
  return (
    <>
      <div
        className={clsx(className, styles.select, {
          [styles.open]: open,
          [styles.required]: required,
          [styles.readonly]: readOnly,
          [styles.disabled]: disabled,
          [styles.invalid]: notValid,
        })}
        autoFocus={autoComplete ? undefined : autoFocus}
        aria-disabled={disabled ? true : undefined}
        aria-readonly={readOnly ? true : undefined}
        aria-invalid={notValid ? true : undefined}
        aria-required={required ? true : undefined}
        data-testid={testId}
        {...referenceProps}
        {...(autoComplete
          ? {
              role: undefined,
              "aria-expanded": undefined,
              "aria-haspopup": undefined,
              "aria-controls": undefined,
              "aria-activedescendant": undefined,
              "aria-autocomplete": undefined,
            }
          : {
              "aria-expanded": open,
              "aria-haspopup": "listbox" as const,
              "aria-controls": listboxId,
            })}
      >
        <div ref={contentRef} className={styles.content}>
          {inputStartAdornment}
          {multiple && renderMultiple()}
          {renderSelector()}
        </div>
        <div
          tabIndex={-1}
          className={styles.actions}
          onClick={handleClose}
          data-testid={makeTestId(testId, "actions")}
        >
          {inputEndAdornment}
          {canClear && (
            <Button
              type="button"
              variant="link"
              tabIndex={-1}
              title={clearIcon.title}
              className={clsx(styles.action, styles.clearIcon)}
              onClick={clearIcon.onClick}
              data-testid={makeTestId(testId, "clear")}
              {...clearIcon.htmlProps}
            >
              {clearIcon.icon}
            </Button>
          )}
          {icons.map(({ key, icon, title, htmlProps, onClick }, index) => (
            <Button
              key={key ?? index}
              type="button"
              variant="link"
              tabIndex={-1}
              title={title}
              data-index={index}
              className={clsx(styles.action)}
              onClick={onClick}
              data-testid={makeTestId(testId, "icon", key ?? index)}
              {...htmlProps}
            >
              {icon}
            </Button>
          ))}
          {toggleIcon && (
            <Button
              type="button"
              variant="link"
              tabIndex={-1}
              title={toggleIcon.title}
              aria-expanded={open}
              className={clsx(styles.action, styles.toggleIcon)}
              onClick={toggleIcon.onClick}
              data-testid={makeTestId(testId, "toggle")}
              {...toggleIcon.htmlProps}
            >
              {toggleIcon.icon}
            </Button>
          )}
        </div>
      </div>
      {open && (
        <FloatingPortal>
          <FloatingFocusManager
            key={hasDropdownOpen ? "opened" : "closed"}
            context={context}
            initialFocus={-1}
            visuallyHiddenDismiss
          >
            <div
              {...getFloatingProps({
                ref: refs.setFloating,
                className: styles.list,
                style: floatingStyles,
                role: "listbox",
                id: listboxId,
                "aria-label": placeholder || "Select options",
              })}
              data-testid={makeTestId(testId, "list")}
            >
              {/* eslint-disable react-hooks/refs -- listRef.current[index] is
                  intentionally mutated inside callback refs passed to
                  floating-ui's getItemProps; the array is a non-reactive
                  lookup table for DOM nodes, not reactive state. */}
              {items.map((item, index) => {
                const { key, ...itemProps } = getItemProps({
                  key: optionKey(item),
                  ref(node) {
                    listRef.current[index] = node;
                  },
                  onClick() {
                    updateValue(item);
                  },
                });
                return (
                  <SelectItem
                    key={key as string}
                    {...itemProps}
                    active={activeIndex === index}
                    selected={!multiple && selectedIndex === index}
                    data-testid={makeTestId(testId, "option", optionKey(item))}
                  >
                    {!!renderOption || optionLabel(item)}
                    {!!renderOption &&
                      renderOption({
                        option: item,
                        active: activeIndex === index,
                      })}
                  </SelectItem>
                );
              })}
              {customOptions?.map((item, index) => (
                <SelectItem
                  {...getItemProps({
                    ref(node) {
                      listRef.current[items.length + index] = node;
                    },
                    onClick(event) {
                      if (item.disabled) return;
                      handleClose();
                      setActiveIndex(null);
                      item.onClick?.(event);
                    },
                  })}
                  key={item.key}
                  className={clsx({ [styles.disabled]: item.disabled })}
                  disabled={item.disabled}
                  aria-disabled={item.disabled}
                  active={
                    !item.disabled && activeIndex === items.length + index
                  }
                  data-testid={makeTestId(testId, "custom-option", item.key)}
                >
                  {item.title}
                </SelectItem>
              ))}
              {/* eslint-enable react-hooks/refs */}
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  );
}) as unknown as <Type, Multiple extends boolean>(
  props: SelectProps<Type, Multiple> & {
    ref?: React.Ref<HTMLDivElement>;
  },
) => React.ReactNode;

type SelectItemProps = React.HTMLProps<HTMLDivElement> & {
  active: boolean;
  selected?: boolean;
};

const SelectItem = forwardRef<HTMLDivElement, SelectItemProps>(
  function SelectOption(props, ref) {
    const { active, selected, children, className, ...rest } = props;
    const id = useId();
    return (
      <div
        ref={ref}
        role="option"
        id={id}
        aria-selected={selected !== undefined ? selected : active}
        aria-current={active ? "true" : undefined}
        className={clsx(className, styles.option, {
          [styles.active]: active,
          [styles.selected]: selected,
        })}
        {...rest}
      >
        {children}
      </div>
    );
  },
);
