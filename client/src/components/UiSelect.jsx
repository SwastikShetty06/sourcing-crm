import React, { useState, useEffect, useRef, useId, useMemo } from 'react';
import { ChevronDown, X } from 'lucide-react';

export function UiSelect({
  label,
  options = [],
  value = '',
  onChange,
  placeholder = 'Select...',
  clearLabel = '',
  allowCreate = false,
  disabled = false,
  required = false,
  error = null,
  className = ''
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const containerRef = useRef(null);
  const listboxId = useId();

  const normalizedOptions = useMemo(
    () =>
      options.map(opt =>
        typeof opt === 'string' ? { value: opt, label: opt } : opt
      ),
    [options]
  );

  const selectedOption = useMemo(
    () => normalizedOptions.find(opt => opt.value === value) || null,
    [normalizedOptions, value]
  );

  // Sync display text when value changes externally
  useEffect(() => {
    if (!isTyping) {
      if (selectedOption) {
        setSearchText(selectedOption.label);
      } else if (allowCreate && value) {
        setSearchText(value);
      } else {
        setSearchText('');
      }
    }
  }, [value, selectedOption, allowCreate, isTyping]);

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setIsTyping(false);
        setHighlightedIndex(-1);
        if (selectedOption) {
          setSearchText(selectedOption.label);
        } else if (allowCreate && value) {
          setSearchText(value);
        } else {
          setSearchText('');
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedOption, allowCreate, value]);

  const query = isTyping ? searchText.trim().toLowerCase() : '';

  const visibleOptions = useMemo(() => {
    if (!query) return normalizedOptions;
    const startsWith = [];
    const contains = [];
    for (const opt of normalizedOptions) {
      const lower = opt.label.toLowerCase();
      if (lower.startsWith(query)) startsWith.push(opt);
      else if (lower.includes(query)) contains.push(opt);
    }
    return [...startsWith, ...contains];
  }, [normalizedOptions, query]);

  const exactMatch = useMemo(
    () => normalizedOptions.find(opt => opt.label.toLowerCase() === query),
    [normalizedOptions, query]
  );

  const canAddNew = allowCreate && query.length >= 2 && !exactMatch;

  // Build keyboard navigation items
  const selectableItems = useMemo(() => {
    const items = [];
    if (clearLabel && !query) {
      items.push({ isClear: true, value: '', label: clearLabel });
    }
    visibleOptions.forEach(opt => items.push(opt));
    if (canAddNew) {
      items.push({ isAdd: true, value: searchText.trim(), label: searchText.trim() });
    }
    return items;
  }, [clearLabel, query, visibleOptions, canAddNew, searchText]);

  function selectItem(item) {
    setIsTyping(false);
    setIsOpen(false);
    setHighlightedIndex(-1);
    if (item.isClear) {
      setSearchText('');
      onChange('');
    } else {
      setSearchText(item.label);
      onChange(item.value);
    }
  }

  function handleKeyDown(e) {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedIndex(0);
      } else if (selectableItems.length > 0) {
        setHighlightedIndex(prev => (prev < selectableItems.length - 1 ? prev + 1 : 0));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setHighlightedIndex(Math.max(0, selectableItems.length - 1));
      } else if (selectableItems.length > 0) {
        setHighlightedIndex(prev => (prev > 0 ? prev - 1 : selectableItems.length - 1));
      }
    } else if (e.key === 'Enter') {
      if (isOpen && highlightedIndex >= 0 && highlightedIndex < selectableItems.length) {
        e.preventDefault();
        selectItem(selectableItems[highlightedIndex]);
      } else if (allowCreate && isTyping && searchText.trim()) {
        e.preventDefault();
        selectItem({ value: searchText.trim(), label: searchText.trim() });
      }
    } else if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        setIsOpen(false);
        setIsTyping(false);
        setHighlightedIndex(-1);
      }
    } else if (e.key === 'Tab') {
      if (isOpen) {
        setIsOpen(false);
        setIsTyping(false);
        setHighlightedIndex(-1);
      }
    }
  }

  const isNewValue = Boolean(allowCreate && value && !selectedOption);

  return (
    <div
      className={`form-group creatable-select-container ${className}`.trim()}
      ref={containerRef}
    >
      {label && (
        <label className="form-label" htmlFor={listboxId}>
          {label}
          {required && <span className="required-mark">*</span>}
        </label>
      )}

      <div className="creatable-select-input-wrapper">
        <input
          id={listboxId}
          type="text"
          className="form-input"
          style={{ paddingRight: isNewValue ? '68px' : '52px' }}
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={`menu-${listboxId}`}
          aria-autocomplete="list"
          aria-activedescendant={
            highlightedIndex >= 0 ? `opt-${listboxId}-${highlightedIndex}` : undefined
          }
          placeholder={clearLabel || placeholder}
          value={searchText}
          disabled={disabled}
          onChange={e => {
            const nextVal = e.target.value;
            setSearchText(nextVal);
            setIsTyping(true);
            setIsOpen(true);
            setHighlightedIndex(-1);
            if (!nextVal) {
              onChange('');
            }
          }}
          onFocus={() => {
            if (!disabled) {
              setIsOpen(true);
              setIsTyping(false);
            }
          }}
          onClick={() => {
            if (!disabled && !isOpen) {
              setIsOpen(true);
              setIsTyping(false);
            }
          }}
          onKeyDown={handleKeyDown}
          autoComplete="off"
        />

        {isNewValue && (
          <span className="creatable-select-badge" style={{ right: '30px' }}>
            new
          </span>
        )}

        {value && !disabled && (
          <button
            type="button"
            className="ui-select-clear-btn"
            aria-label={`Clear ${label || 'selection'}`}
            onClick={e => {
              e.stopPropagation();
              setSearchText('');
              setIsTyping(false);
              onChange('');
              setIsOpen(false);
            }}
          >
            <X size={13} strokeWidth={1.75} />
          </button>
        )}

        <ChevronDown
          size={14}
          strokeWidth={1.75}
          className={`ui-select-chevron ${isOpen ? 'open' : ''}`}
        />
      </div>

      {error && <span className="form-error">{error}</span>}

      {isOpen && !disabled && (
        <div
          id={`menu-${listboxId}`}
          className="creatable-select-menu"
          role="listbox"
        >
          {selectableItems.length === 0 && (
            <div
              className="creatable-select-option"
              style={{ color: 'var(--muted)', cursor: 'default' }}
            >
              No matching options
            </div>
          )}

          {selectableItems.map((item, idx) => {
            const isHighlighted = idx === highlightedIndex;
            if (item.isAdd) {
              return (
                <div
                  key={`add-${item.value}`}
                  id={`opt-${listboxId}-${idx}`}
                  role="option"
                  aria-selected={false}
                  className={`creatable-select-add-row ${isHighlighted ? 'focused' : ''}`}
                  onClick={() => selectItem(item)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                >
                  Add &ldquo;{item.label}&rdquo; as new {label ? label.toLowerCase() : 'item'}
                </div>
              );
            }

            const isSelected = item.isClear ? !value : value === item.value;
            return (
              <div
                key={item.isClear ? '__clear__' : item.value}
                id={`opt-${listboxId}-${idx}`}
                role="option"
                aria-selected={isSelected}
                className={`creatable-select-option ${isHighlighted ? 'focused' : ''}`}
                style={
                  isSelected
                    ? { fontWeight: 600, color: 'var(--accent)' }
                    : item.isClear
                    ? { color: 'var(--muted)' }
                    : undefined
                }
                onClick={() => selectItem(item)}
                onMouseEnter={() => setHighlightedIndex(idx)}
              >
                <span>{item.label}</span>
                {isSelected && (
                  <span style={{ fontSize: '11px', color: 'var(--accent)' }}>Selected</span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
