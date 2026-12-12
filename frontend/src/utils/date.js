import { format, isValid } from 'date-fns';

export const formatDate = (value, pattern = 'dd MMM yyyy') => {
  if (!value) return '—';
  const d = new Date(value);
  return isValid(d) ? format(d, pattern) : '—';
};

export const formatDateTime = (value) => {
  return formatDate(value, 'dd MMM yyyy, hh:mm a');
};

export const toInputDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return isValid(d) ? format(d, 'yyyy-MM-dd') : '';
};
