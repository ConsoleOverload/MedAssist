import { useCallback, useState } from 'react';

/** Form values plus per-field errors. `bind(name)` returns the props for an input. */
export const useForm = (initialValues) => {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});

  const setValue = useCallback((name, value) => {
    setValues((previous) => ({ ...previous, [name]: value }));
    setErrors((previous) => (previous[name] ? { ...previous, [name]: undefined } : previous));
  }, []);

  const bind = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (event) => setValue(name, event.target.value),
  });

  /** Checks { field: message } rules, where a rule returns a message when something is wrong. */
  const validate = (rules) => {
    const found = Object.fromEntries(
      Object.entries(rules)
        .map(([name, rule]) => [name, rule(values[name], values)])
        .filter(([, message]) => message)
    );
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  /** For useAction's `onError`: shows server validation messages beside the matching fields. */
  const showServerErrors = (error) => {
    const known = Object.entries(error.fields ?? {}).filter(([name]) => name in values);
    if (known.length === 0) return false;
    setErrors(Object.fromEntries(known));
    return true;
  };

  const reset = useCallback(
    (next = initialValues) => {
      setValues(next);
      setErrors({});
    },
    [initialValues]
  );

  return { values, errors, bind, setValue, validate, showServerErrors, reset };
};

export const required = (message) => (value) => (String(value ?? '').trim() ? null : message);
